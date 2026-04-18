import fs from 'node:fs';
import path from 'node:path';

import {XMLParser} from 'fast-xml-parser';
import JSZip from 'jszip';

import {getActiveBookFileByBookId, getCatalogBookById} from './bookRepository.js';
import {resolveStoredShelfPath} from './pathUtils.js';
import type {ReaderBookPayload, ReaderChapterRecord} from './types.js';

interface ParsedChapter extends ReaderChapterRecord {
  paragraphs: string[];
}

interface CachedReaderDocument {
  author: string;
  cacheKey: string;
  chapters: ParsedChapter[];
  title: string;
}

interface ManifestItem {
  href: string;
  id: string;
  mediaType: string;
  properties: string[];
}

interface SpineItemRef {
  itemIdRef: string;
}

const xmlParser = new XMLParser({
  attributeNamePrefix: '',
  ignoreAttributes: false,
  textNodeName: '#text',
  trimValues: true,
});

const readerDocumentCache = new Map<string, CachedReaderDocument>();

export class ReaderBookUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ReaderBookUnavailableError';
  }
}

export async function getReaderBook(bookId: string, chapterId?: string): Promise<ReaderBookPayload | null> {
  const book = getCatalogBookById(bookId);
  const activeBookFile = getActiveBookFileByBookId(bookId);

  if (!book || !activeBookFile) {
    return null;
  }

  const cacheKey = `${activeBookFile.contentFingerprint}:${activeBookFile.fileMtime}`;
  const cachedDocument = readerDocumentCache.get(bookId);
  const readerDocument = cachedDocument?.cacheKey === cacheKey
    ? cachedDocument
    : await loadReaderDocument(bookId, cacheKey, resolveStoredShelfPath(activeBookFile.storedPath), {
      author: book.author,
      title: book.title,
    });

  const selectedChapter = selectChapter(readerDocument.chapters, chapterId);

  return {
    author: readerDocument.author,
    bookId,
    chapterParagraphs: selectedChapter.paragraphs,
    chapters: readerDocument.chapters.map(({id, order, title}) => ({id, order, title})),
    selectedChapterId: selectedChapter.id,
    selectedChapterTitle: selectedChapter.title,
    title: readerDocument.title,
  };
}

async function loadReaderDocument(
  bookId: string,
  cacheKey: string,
  absolutePath: string,
  book: {author: string; title: string},
) {
  const chapters = await readEpubChapters(absolutePath, book.title);

  if (chapters.length === 0) {
    throw new ReaderBookUnavailableError('This EPUB does not contain readable chapters yet.');
  }

  const readerDocument: CachedReaderDocument = {
    author: book.author,
    cacheKey,
    chapters,
    title: book.title,
  };

  readerDocumentCache.set(bookId, readerDocument);
  return readerDocument;
}

async function readEpubChapters(filePath: string, fallbackTitle: string): Promise<ParsedChapter[]> {
  const epubBuffer = await fs.promises.readFile(filePath);
  const zip = await JSZip.loadAsync(epubBuffer);
  const opfPath = await findPackageDocumentPath(zip);
  const opfDocument = await readZipText(zip, opfPath);
  const opf = parseXmlRecord(opfDocument);
  const packageDocument = getRecord(opf.package);

  if (!packageDocument) {
    throw new ReaderBookUnavailableError('EPUB package document is invalid.');
  }

  const manifestItems = asArray(getRecord(packageDocument.manifest)?.item)
    .map(getRecord)
    .filter((item): item is XmlRecord => item !== null)
    .map(mapManifestItem);
  const manifestById = new Map(manifestItems.map((item) => [item.id, item]));
  const spine = getRecord(packageDocument.spine);
  const spineItems = asArray(spine?.itemref)
    .map(getRecord)
    .filter((item): item is XmlRecord => item !== null)
    .map((item) => ({
      itemIdRef: typeof item.idref === 'string' ? item.idref : '',
    }))
    .filter((item): item is SpineItemRef => item.itemIdRef.length > 0);
  const opfDirectoryPath = path.posix.dirname(opfPath);
  const titleByPath = await buildTitleByPathMap(zip, opfDirectoryPath, manifestItems, spine);
  const chapters: ParsedChapter[] = [];

  for (const [index, spineItem] of spineItems.entries()) {
    const manifestItem = manifestById.get(spineItem.itemIdRef);

    if (!manifestItem || manifestItem.properties.includes('nav') || !isReadableDocument(manifestItem.mediaType)) {
      continue;
    }

    const chapterZipPath = resolveZipHref(opfDirectoryPath, manifestItem.href);
    const chapterMarkup = await readZipText(zip, chapterZipPath);
    const paragraphs = extractParagraphsFromMarkup(chapterMarkup);

    if (paragraphs.length === 0) {
      continue;
    }

    chapters.push({
      id: manifestItem.id || `chapter-${index + 1}`,
      order: chapters.length + 1,
      paragraphs,
      title:
        titleByPath.get(stripFragment(chapterZipPath))
        ?? extractDocumentTitle(chapterMarkup)
        ?? `Chapter ${chapters.length + 1}`,
    });
  }

  if (chapters.length > 0) {
    return chapters;
  }

  return [
    {
      id: 'chapter-1',
      order: 1,
      paragraphs: [`${fallbackTitle} does not include readable paragraph content yet.`],
      title: fallbackTitle,
    },
  ];
}

async function buildTitleByPathMap(
  zip: JSZip,
  opfDirectoryPath: string,
  manifestItems: ManifestItem[],
  spine: XmlRecord | null,
) {
  const titleByPath = new Map<string, string>();
  const navItem = manifestItems.find((item) => item.properties.includes('nav'));

  if (navItem) {
    try {
      const navPath = resolveZipHref(opfDirectoryPath, navItem.href);
      const navDocument = await readZipText(zip, navPath);

      for (const [chapterPath, title] of parseNavTitles(navDocument, navPath)) {
        titleByPath.set(chapterPath, title);
      }
    } catch {
      // Ignore malformed navigation documents and fall back to chapter titles.
    }
  }

  const ncxId = typeof spine?.toc === 'string' ? spine.toc : '';
  const ncxItem = (ncxId ? manifestItems.find((item) => item.id === ncxId) : null)
    ?? manifestItems.find((item) => item.mediaType === 'application/x-dtbncx+xml');

  if (ncxItem) {
    try {
      const ncxPath = resolveZipHref(opfDirectoryPath, ncxItem.href);
      const ncxDocument = await readZipText(zip, ncxPath);

      for (const [chapterPath, title] of parseNcxTitles(ncxDocument, ncxPath)) {
        if (!titleByPath.has(chapterPath)) {
          titleByPath.set(chapterPath, title);
        }
      }
    } catch {
      // Ignore malformed NCX documents and fall back to chapter titles.
    }
  }

  return titleByPath;
}

function parseNavTitles(markup: string, navPath: string) {
  const titleByPath = new Map<string, string>();
  const anchorPattern = /<a\b[^>]*href\s*=\s*(['"])(.*?)\1[^>]*>([\s\S]*?)<\/a>/gi;

  for (const match of markup.matchAll(anchorPattern)) {
    const href = match[2]?.trim();
    const title = stripMarkupToText(match[3] ?? '');

    if (!href || !title) {
      continue;
    }

    titleByPath.set(stripFragment(resolveZipHref(path.posix.dirname(navPath), href)), title);
  }

  return titleByPath;
}

function parseNcxTitles(markup: string, ncxPath: string) {
  const document = parseXmlRecord(markup);
  const ncx = getRecord(document.ncx) ?? getRecord(document);
  const titleByPath = new Map<string, string>();
  const navMap = getRecord(ncx?.navMap);

  collectNcxTitles(asArray(navMap?.navPoint), path.posix.dirname(ncxPath), titleByPath);
  return titleByPath;
}

function collectNcxTitles(entries: unknown[], basePath: string, titleByPath: Map<string, string>) {
  for (const entry of entries) {
    const navPoint = getRecord(entry);

    if (!navPoint) {
      continue;
    }

    const content = getRecord(navPoint.content);
    const title = readNavLabelText(navPoint.navLabel);

    if (typeof content?.src === 'string' && title) {
      titleByPath.set(stripFragment(resolveZipHref(basePath, content.src)), title);
    }

    collectNcxTitles(asArray(navPoint.navPoint), basePath, titleByPath);
  }
}

function readNavLabelText(value: unknown): string {
  const record = getRecord(value);

  if (!record) {
    return '';
  }

  const directText = readElementText(record.text);

  if (directText) {
    return directText;
  }

  return stripMarkupToText(String(record['#text'] ?? ''));
}

function mapManifestItem(item: XmlRecord): ManifestItem {
  return {
    href: typeof item.href === 'string' ? item.href : '',
    id: typeof item.id === 'string' ? item.id : '',
    mediaType: typeof item['media-type'] === 'string' ? item['media-type'] : '',
    properties: typeof item.properties === 'string'
      ? item.properties.split(/\s+/).filter(Boolean)
      : [],
  };
}

function isReadableDocument(mediaType: string) {
  return mediaType === 'application/xhtml+xml' || mediaType === 'text/html' || mediaType === '';
}

function selectChapter(chapters: ParsedChapter[], chapterId?: string) {
  if (chapterId) {
    const requestedChapter = chapters.find((chapter) => chapter.id === chapterId);

    if (requestedChapter) {
      return requestedChapter;
    }
  }

  return chapters[0];
}

async function findPackageDocumentPath(zip: JSZip) {
  const containerDocument = await readZipText(zip, 'META-INF/container.xml');
  const container = parseXmlRecord(containerDocument);
  const rootfiles = getRecord(getRecord(container.container)?.rootfiles);
  const rootfile = asArray(rootfiles?.rootfile)
    .map(getRecord)
    .find((entry) => typeof entry?.['full-path'] === 'string');

  if (!rootfile || typeof rootfile['full-path'] !== 'string') {
    throw new ReaderBookUnavailableError('EPUB container does not declare a package document.');
  }

  return normalizeZipPath(rootfile['full-path']);
}

async function readZipText(zip: JSZip, zipPath: string) {
  const normalizedPath = normalizeZipPath(zipPath);
  const file = zip.file(normalizedPath);

  if (!file) {
    throw new ReaderBookUnavailableError(`EPUB entry not found: ${normalizedPath}`);
  }

  return file.async('text');
}

function extractDocumentTitle(markup: string) {
  const titleMatch = markup.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
  const headingMatch = markup.match(/<h[1-3]\b[^>]*>([\s\S]*?)<\/h[1-3]>/i);

  return stripMarkupToText(titleMatch?.[1] ?? headingMatch?.[1] ?? '');
}

function extractParagraphsFromMarkup(markup: string) {
  const bodyMarkup = extractBodyMarkup(markup)
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<\s*br\s*\/?\s*>/gi, '\n')
    .replace(/<\s*(p|div|section|article|blockquote|pre|li|h[1-6]|tr|td)[^>]*>/gi, '\n')
    .replace(/<\/\s*(p|div|section|article|blockquote|pre|li|h[1-6]|tr|td)\s*>/gi, '\n\n');
  const plainText = decodeHtmlEntities(bodyMarkup.replace(/<[^>]+>/g, ' '))
    .replace(/\r/g, '')
    .replace(/[^\S\n]+/g, ' ')
    .replace(/\n[ \t]+/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  if (!plainText) {
    return [];
  }

  return plainText
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.replace(/\s*\n\s*/g, ' ').trim())
    .filter(Boolean);
}

function extractBodyMarkup(markup: string) {
  const bodyMatch = markup.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i);
  return bodyMatch?.[1] ?? markup;
}

function stripMarkupToText(value: string) {
  return decodeHtmlEntities(value.replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

function decodeHtmlEntities(value: string) {
  const namedEntities: Record<string, string> = {
    amp: '&',
    apos: '\'',
    gt: '>',
    hellip: '...',
    lt: '<',
    mdash: '-',
    nbsp: ' ',
    ndash: '-',
    quot: '"',
  };

  return value.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (_match, entity: string) => {
    if (entity.startsWith('#x') || entity.startsWith('#X')) {
      const codePoint = Number.parseInt(entity.slice(2), 16);
      return Number.isFinite(codePoint) ? String.fromCodePoint(codePoint) : '';
    }

    if (entity.startsWith('#')) {
      const codePoint = Number.parseInt(entity.slice(1), 10);
      return Number.isFinite(codePoint) ? String.fromCodePoint(codePoint) : '';
    }

    return namedEntities[entity] ?? '';
  });
}

function parseXmlRecord(xml: string) {
  return getRecord(xmlParser.parse(xml)) ?? {};
}

function getRecord(value: unknown): XmlRecord | null {
  if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
    return value as XmlRecord;
  }

  return null;
}

function asArray(value: unknown): unknown[] {
  if (Array.isArray(value)) {
    return value;
  }

  return value === undefined || value === null ? [] : [value];
}

function readElementText(value: unknown): string {
  if (typeof value === 'string' || typeof value === 'number') {
    return String(value).trim();
  }

  const record = getRecord(value);

  if (!record) {
    return '';
  }

  if (typeof record['#text'] === 'string' || typeof record['#text'] === 'number') {
    return String(record['#text']).trim();
  }

  return '';
}

function resolveZipHref(basePath: string, href: string) {
  return normalizeZipPath(path.posix.join(basePath === '.' ? '' : basePath, safeDecodeUri(href)));
}

function normalizeZipPath(zipPath: string) {
  const normalizedPath = path.posix.normalize(zipPath).replace(/^\/+/, '').replace(/^\.\//, '');

  if (normalizedPath === '..' || normalizedPath.startsWith('../')) {
    throw new ReaderBookUnavailableError(`Unsafe EPUB entry path: ${zipPath}`);
  }

  return normalizedPath;
}

function safeDecodeUri(value: string) {
  try {
    return decodeURI(value);
  } catch {
    return value;
  }
}

function stripFragment(value: string) {
  return value.replace(/#.*$/, '');
}

type XmlRecord = Record<string, unknown>;
