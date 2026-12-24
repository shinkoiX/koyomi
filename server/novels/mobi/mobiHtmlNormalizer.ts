import fs from 'node:fs';
import path from 'node:path';

import * as cheerio from 'cheerio';
import type {Kf8TocItem, MobiTocItem} from '@lingo-reader/mobi-parser';
import sharp from 'sharp';

import {buildEpubBookStylesheet} from '../../../shared/epubBookStyles/epubBookStylesheet.js';
import {
  extractDocumentTitle,
  extractParagraphsFromMarkup,
  markLeadingChapterTitleParagraph,
} from '../../epub/epubChapterHtml.js';
import type {ParsedChapter} from '../../epub/epubReaderTypes.js';
import {escapeHtmlAttribute} from '../../epub/epubXmlUtils.js';
import {buildReaderResourceUrl} from '../../epub/readerHtmlLinks.js';
import {isPathWithinDirectory} from '../../pathUtils.js';
import {ReaderBookUnavailableError} from '../../readerErrors.js';
import type {LoadedMobiParser} from './mobiDocumentLoader.js';

interface TocTitleInfo {
  majorTitle?: string;
  title: string;
}

interface NormalizedMobiChapterDocument {
  sourceSpine: number;
  chapterId: string;
  documentPath: string;
  markup: string;
}

interface MobiDocumentInput {
  bookId: string;
  fallbackTitle: string;
  loaded: LoadedMobiParser;
  resourceDirectoryPath: string;
  resourceVersion: string;
}

export async function buildMobiReaderDocument(input: MobiDocumentInput) {
  const spine = await readMobiSpine(input);
  const {documents} = spine;
  const bookStylesheet = await buildEpubBookStylesheet({
    documents: documents.map((document) => ({
      markup: document.markup,
      path: document.documentPath,
    })),
    readStylesheet: async (stylesheetPath) => readRelativeTextResource(
      input.resourceDirectoryPath,
      stylesheetPath,
    ),
    resolveResourceUrl: (resourcePath) => {
      const normalized = normalizeRelativeResourcePath(resourcePath);

      if (!normalized || !hasRelativeResourceFile(input.resourceDirectoryPath, normalized)) {
        return null;
      }

      return buildReaderResourceUrl(input.bookId, normalized, input.resourceVersion);
    },
  });

  return {
    bookStylesheet: bookStylesheet.css,
    chapters: collectMobiChapters(input, spine, bookStylesheet.embeddedFontFamilies),
  };
}

export async function readMobiChapterStructure(input: MobiDocumentInput) {
  return collectMobiChapters(input, await readMobiSpine(input));
}

async function readMobiSpine(input: MobiDocumentInput) {
  const {parser} = input.loaded;
  const spine = parser.getSpine();
  const tocTitlesByChapterId = buildTocTitlesByChapterId(input.loaded);
  const imageDimensionCache = new Map<string, Promise<{height: number; width: number} | null>>();
  const documents: NormalizedMobiChapterDocument[] = [];
  const chapterIdByPath = new Map<string, string>();

  for (const [index, spineChapter] of spine.entries()) {
    const processed = safeLoadMobiChapter(parser, spineChapter.id);

    if (!processed || !processed.html.trim()) {
      continue;
    }

    const chapterId = `mobi-chapter-${spineChapter.id}`;
    const documentPath = `chapter-${index + 1}.xhtml`;
    const cssLinks = processed.css
      .map((cssPart) => toRelativeResourcePath(input.resourceDirectoryPath, cssPart.href))
      .filter((href): href is string => Boolean(href));
    const normalizedMarkup = await normalizeMobiChapterHtml({
      bodyHtml: processed.html,
      cssHrefs: cssLinks,
      imageDimensionCache,
      resourceDirectoryPath: input.resourceDirectoryPath,
    });

    documents.push({
      sourceSpine: index + 1,
      chapterId,
      documentPath,
      markup: normalizedMarkup,
    });
    chapterIdByPath.set(documentPath, chapterId);
  }

  if (documents.length === 0) {
    throw new ReaderBookUnavailableError('This MOBI/AZW3 book does not contain readable chapters.');
  }

  return {documents, chapterIdByPath, tocTitlesByChapterId};
}

function collectMobiChapters(
  input: MobiDocumentInput,
  {documents, chapterIdByPath, tocTitlesByChapterId}: Awaited<ReturnType<typeof readMobiSpine>>,
  embeddedFontFamilies?: ReadonlySet<string>,
) {
  const chapters: ParsedChapter[] = [];

  for (const document of documents) {
    const paragraphs = extractParagraphsFromMarkup(
      input.bookId,
      document.documentPath,
      document.markup,
      chapterIdByPath,
      input.resourceVersion,
      embeddedFontFamilies,
    );

    if (paragraphs.length === 0) {
      continue;
    }

    const rawSpineId = document.chapterId.replace(/^mobi-chapter-/, '');
    const tocTitle = tocTitlesByChapterId.get(rawSpineId);
    const sourceTitle = tocTitle?.title || extractDocumentTitle(document.markup);
    const title = sourceTitle || (documents.length === 1 ? input.fallbackTitle : `Chapter ${chapters.length + 1}`);

    chapters.push({
      id: document.chapterId,
      ...(!sourceTitle && documents.length === 1 && {bookTitleSuffix: ''}),
      sourceSpine: document.sourceSpine,
      ...(tocTitle?.majorTitle ? {majorTitle: tocTitle.majorTitle} : {}),
      order: chapters.length + 1,
      paragraphs: markLeadingChapterTitleParagraph(paragraphs, title),
      title,
    });
  }

  if (chapters.length === 0) {
    throw new ReaderBookUnavailableError('This MOBI/AZW3 book does not contain readable paragraph content.');
  }

  return chapters;
}

function safeLoadMobiChapter(parser: LoadedMobiParser['parser'], chapterId: string) {
  try {
    return parser.loadChapter(chapterId);
  } catch {
    return undefined;
  }
}

function buildTocTitlesByChapterId(loaded: LoadedMobiParser) {
  const titlesByChapterId = new Map<string, TocTitleInfo>();
  const tocItems = loaded.parser.getToc();

  const walk = (items: Array<Kf8TocItem | MobiTocItem>, majorTitle?: string) => {
    for (const item of items) {
      const label = item.label.trim();
      const hasChildren = Boolean(item.children && item.children.length > 0);
      const nextMajorTitle = hasChildren && label ? label : majorTitle;

      if (label && item.href) {
        try {
          const resolved = loaded.parser.resolveHref(item.href);

          if (resolved?.id && !titlesByChapterId.has(resolved.id)) {
            titlesByChapterId.set(resolved.id, {
              ...(majorTitle && majorTitle !== label ? {majorTitle} : {}),
              title: label,
            });
          }
        } catch {
          // Ignore malformed TOC href entries.
        }
      }

      if (item.children && item.children.length > 0) {
        walk(item.children, nextMajorTitle);
      }
    }
  };

  walk(tocItems);
  return titlesByChapterId;
}

async function normalizeMobiChapterHtml(input: {
  bodyHtml: string;
  cssHrefs: string[];
  imageDimensionCache: Map<string, Promise<{height: number; width: number} | null>>;
  resourceDirectoryPath: string;
}) {
  const rewrittenBodyHtml = rewriteAbsoluteResourcePaths(input.bodyHtml, input.resourceDirectoryPath);
  const headLinks = input.cssHrefs
    .map((href) => `<link rel="stylesheet" href="${escapeHtmlAttribute(href)}" />`)
    .join('');
  const wrappedHtml = `<!DOCTYPE html><html><head>${headLinks}</head><body>${rewrittenBodyHtml}</body></html>`;
  const document = cheerio.load(wrappedHtml, {xml: false});

  for (const element of document('img, image').toArray()) {
    const selectedElement = document(element);
    const rawReference = selectedElement.attr('src')
      ?? selectedElement.attr('href')
      ?? selectedElement.attr('xlink:href');

    if (!rawReference) {
      continue;
    }

    const relativeReference = toRelativeResourcePath(input.resourceDirectoryPath, rawReference)
      ?? normalizeRelativeResourcePath(rawReference);

    if (!relativeReference) {
      continue;
    }

    if (selectedElement.attr('src') !== undefined) {
      selectedElement.attr('src', relativeReference);
    } else if (selectedElement.attr('href') !== undefined) {
      selectedElement.attr('href', relativeReference);
    } else if (selectedElement.attr('xlink:href') !== undefined) {
      selectedElement.attr('xlink:href', relativeReference);
    }

    const dimensions = await readImageDimensions(
      input.resourceDirectoryPath,
      relativeReference,
      input.imageDimensionCache,
    );

    if (dimensions) {
      selectedElement.attr('width', String(dimensions.width));
      selectedElement.attr('height', String(dimensions.height));
    }
  }

  return document.xml();
}

function rewriteAbsoluteResourcePaths(content: string, resourceDirectoryPath: string) {
  const resolvedRoot = path.resolve(resourceDirectoryPath);
  const variants = new Set([
    resolvedRoot,
    resolvedRoot.replace(/\\/g, '/'),
  ]);
  let rewritten = content;

  for (const variant of variants) {
    const prefixWithSlash = variant.endsWith('/') || variant.endsWith('\\')
      ? variant
      : `${variant}/`;
    const prefixWithBackslash = variant.endsWith('\\') ? variant : `${variant}\\`;
    rewritten = rewritten.split(prefixWithSlash).join('');
    rewritten = rewritten.split(prefixWithBackslash).join('');
  }

  return rewritten;
}

function toRelativeResourcePath(resourceDirectoryPath: string, candidatePath: string) {
  const trimmed = candidatePath.trim();

  if (!trimmed || /^(?:https?:|data:|mailto:|#)/i.test(trimmed)) {
    return null;
  }

  const resolvedRoot = path.resolve(resourceDirectoryPath);

  if (path.isAbsolute(trimmed)) {
    const resolvedTarget = path.resolve(trimmed);

    if (!isPathWithinDirectory(resolvedRoot, resolvedTarget)) {
      return null;
    }

    return path.relative(resolvedRoot, resolvedTarget).replace(/\\/g, '/');
  }

  return normalizeRelativeResourcePath(trimmed);
}

function normalizeRelativeResourcePath(candidatePath: string) {
  const cleaned = candidatePath.trim().replace(/[?#].*$/, '').replace(/\\/g, '/').replace(/^\/+/, '');

  if (!cleaned || /^(?:[a-z][a-z\d+.-]*:)/i.test(cleaned)) {
    return null;
  }

  const normalized = path.posix.normalize(cleaned);

  if (normalized === '.' || normalized === '..' || normalized.startsWith('../')) {
    return null;
  }

  return normalized;
}

function hasRelativeResourceFile(resourceDirectoryPath: string, relativePath: string) {
  const resolvedRoot = path.resolve(resourceDirectoryPath);
  const resolvedTarget = path.resolve(resolvedRoot, relativePath);

  return isPathWithinDirectory(resolvedRoot, resolvedTarget) && fs.existsSync(resolvedTarget);
}

async function readRelativeTextResource(resourceDirectoryPath: string, relativePath: string) {
  const normalized = normalizeRelativeResourcePath(relativePath);

  if (!normalized || !hasRelativeResourceFile(resourceDirectoryPath, normalized)) {
    return null;
  }

  const filePath = path.resolve(resourceDirectoryPath, normalized);
  const content = await fs.promises.readFile(filePath, 'utf8');
  return rewriteAbsoluteResourcePaths(content, resourceDirectoryPath);
}

function readImageDimensions(
  resourceDirectoryPath: string,
  relativePath: string,
  dimensionCache: Map<string, Promise<{height: number; width: number} | null>>,
) {
  const cached = dimensionCache.get(relativePath);

  if (cached !== undefined) {
    return cached;
  }

  const promise = (async () => {
    if (!hasRelativeResourceFile(resourceDirectoryPath, relativePath)) {
      return null;
    }

    try {
      const metadata = await sharp(path.resolve(resourceDirectoryPath, relativePath)).metadata();
      const width = metadata.autoOrient.width;
      const height = metadata.autoOrient.height;
      return width > 0 && height > 0 ? {height, width} : null;
    } catch {
      return null;
    }
  })();

  dimensionCache.set(relativePath, promise);
  return promise;
}
