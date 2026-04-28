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

interface TocEntry {
  path: string;
  title: string;
}

const xmlParser = new XMLParser({
  attributeNamePrefix: '',
  ignoreAttributes: false,
  textNodeName: '#text',
  trimValues: true,
});

const preserveOrderXmlParser = new XMLParser({
  ignoreAttributes: false,
  preserveOrder: true,
  trimValues: false,
});

const readerDocumentCache = new Map<string, CachedReaderDocument>();
const paragraphTags = new Set(['p', 'blockquote', 'pre', 'li', 'figcaption', 'dt', 'dd', 'caption', 'td', 'th']);
const paragraphHeadingTags = new Set(['h1', 'h2', 'h3', 'h4', 'h5', 'h6']);
const containerTags = new Set([
  'html',
  'body',
  'section',
  'article',
  'div',
  'main',
  'aside',
  'nav',
  'ol',
  'ul',
  'table',
  'tbody',
  'thead',
  'tfoot',
  'tr',
  'figure',
]);
const inlineTags = new Set([
  'ruby',
  'rb',
  'rt',
  'rp',
  'span',
  'em',
  'strong',
  'b',
  'i',
  'u',
  'small',
  'sup',
  'sub',
  'cite',
  'code',
  'mark',
  's',
  'del',
  'ins',
  'kbd',
  'samp',
  'var',
  'br',
  'wbr',
]);
const ignoredTags = new Set(['script', 'style', 'math', 'iframe', 'object']);

export class ReaderBookUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ReaderBookUnavailableError';
  }
}

export class ReaderResourceUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ReaderResourceUnavailableError';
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
  const chapters = await readEpubChapters(bookId, absolutePath, book.title);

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

export async function getReaderResource(bookId: string, resourcePath: string) {
  const activeBookFile = getActiveBookFileByBookId(bookId);

  if (!activeBookFile) {
    throw new ReaderResourceUnavailableError('Book resource not found.');
  }

  const zip = await JSZip.loadAsync(await fs.promises.readFile(resolveStoredShelfPath(activeBookFile.storedPath)));
  const normalizedResourcePath = normalizeZipPath(resourcePath);
  const file = zip.file(normalizedResourcePath);

  if (!file) {
    throw new ReaderResourceUnavailableError(`Book resource not found: ${normalizedResourcePath}`);
  }

  return {
    buffer: await file.async('nodebuffer'),
    contentType: guessContentType(normalizedResourcePath),
    path: normalizedResourcePath,
  };
}

async function readEpubChapters(bookId: string, filePath: string, fallbackTitle: string): Promise<ParsedChapter[]> {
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
  const tocEntries = await buildTocEntries(zip, opfDirectoryPath, manifestItems, spine);

  if (tocEntries.length === 0) {
    return readSpineAsStandaloneChapters(
      bookId,
      zip,
      opfDirectoryPath,
      manifestById,
      spineItems,
      fallbackTitle,
      buildStandaloneChapterIdByPath(opfDirectoryPath, manifestById, spineItems),
    );
  }

  const tocEntryByPath = new Map<string, TocEntry>();

  for (const tocEntry of tocEntries) {
    if (!tocEntryByPath.has(tocEntry.path)) {
      tocEntryByPath.set(tocEntry.path, tocEntry);
    }
  }

  const chapterIdByPath = buildTocChapterIdByPath(opfDirectoryPath, manifestById, spineItems, tocEntryByPath);
  const chapters: ParsedChapter[] = [];
  let currentChapter: ParsedChapter | null = null;
  let frontMatterParagraphs: string[] = [];

  for (const [index, spineItem] of spineItems.entries()) {
    const manifestItem = manifestById.get(spineItem.itemIdRef);

    if (!manifestItem || manifestItem.properties.includes('nav') || !isReadableDocument(manifestItem.mediaType)) {
      continue;
    }

    const chapterZipPath = resolveZipHref(opfDirectoryPath, manifestItem.href);
    const chapterMarkup = await readZipText(zip, chapterZipPath);
    const paragraphs = extractParagraphsFromMarkup(bookId, chapterZipPath, chapterMarkup, chapterIdByPath);
    const chapterPath = stripFragment(chapterZipPath);
    const tocEntry = tocEntryByPath.get(chapterPath) ?? null;

    if (paragraphs.length === 0) {
      continue;
    }

    if (tocEntry) {
      if (frontMatterParagraphs.length > 0) {
        chapters.push({
          id: 'front-matter',
          order: chapters.length + 1,
          paragraphs: frontMatterParagraphs,
          title: fallbackTitle,
        });
        frontMatterParagraphs = [];
      }

      if (currentChapter) {
        chapters.push(currentChapter);
      }

      currentChapter = {
        id: manifestItem.id || `chapter-${index + 1}`,
        order: chapters.length + 1,
        paragraphs: markLeadingChapterTitleParagraph(paragraphs, tocEntry.title),
        title: tocEntry.title,
      };
      continue;
    }

    if (!currentChapter) {
      frontMatterParagraphs = frontMatterParagraphs.concat(paragraphs);
      continue;
    }

    currentChapter.paragraphs.push(...paragraphs);
  }

  if (frontMatterParagraphs.length > 0) {
    chapters.push({
      id: 'front-matter',
      order: chapters.length + 1,
      paragraphs: frontMatterParagraphs,
      title: fallbackTitle,
    });
  }

  if (currentChapter) {
    chapters.push(currentChapter);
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

async function readSpineAsStandaloneChapters(
  bookId: string,
  zip: JSZip,
  opfDirectoryPath: string,
  manifestById: Map<string, ManifestItem>,
  spineItems: SpineItemRef[],
  fallbackTitle: string,
  chapterIdByPath: Map<string, string>,
) {
  const chapters: ParsedChapter[] = [];

  for (const [index, spineItem] of spineItems.entries()) {
    const manifestItem = manifestById.get(spineItem.itemIdRef);

    if (!manifestItem || manifestItem.properties.includes('nav') || !isReadableDocument(manifestItem.mediaType)) {
      continue;
    }

    const chapterZipPath = resolveZipHref(opfDirectoryPath, manifestItem.href);
    const chapterMarkup = await readZipText(zip, chapterZipPath);
    const paragraphs = extractParagraphsFromMarkup(bookId, chapterZipPath, chapterMarkup, chapterIdByPath);
    const title = extractDocumentTitle(chapterMarkup) || `Chapter ${chapters.length + 1}`;

    if (paragraphs.length === 0) {
      continue;
    }

    chapters.push({
      id: manifestItem.id || `chapter-${index + 1}`,
      order: chapters.length + 1,
      paragraphs: markLeadingChapterTitleParagraph(paragraphs, title),
      title,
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
  ] satisfies ParsedChapter[];
}

function buildTocChapterIdByPath(
  opfDirectoryPath: string,
  manifestById: Map<string, ManifestItem>,
  spineItems: SpineItemRef[],
  tocEntryByPath: Map<string, TocEntry>,
) {
  const chapterIdByPath = new Map<string, string>();
  let currentChapterId: string | null = null;

  for (const [index, spineItem] of spineItems.entries()) {
    const manifestItem = manifestById.get(spineItem.itemIdRef);

    if (!manifestItem || manifestItem.properties.includes('nav') || !isReadableDocument(manifestItem.mediaType)) {
      continue;
    }

    const chapterPath = stripFragment(resolveZipHref(opfDirectoryPath, manifestItem.href));
    const tocEntry = tocEntryByPath.get(chapterPath);

    if (tocEntry) {
      currentChapterId = manifestItem.id || `chapter-${index + 1}`;
      chapterIdByPath.set(chapterPath, currentChapterId);
      continue;
    }

    if (!currentChapterId) {
      chapterIdByPath.set(chapterPath, 'front-matter');
      continue;
    }

    chapterIdByPath.set(chapterPath, currentChapterId);
  }

  return chapterIdByPath;
}

function buildStandaloneChapterIdByPath(
  opfDirectoryPath: string,
  manifestById: Map<string, ManifestItem>,
  spineItems: SpineItemRef[],
) {
  const chapterIdByPath = new Map<string, string>();

  for (const [index, spineItem] of spineItems.entries()) {
    const manifestItem = manifestById.get(spineItem.itemIdRef);

    if (!manifestItem || manifestItem.properties.includes('nav') || !isReadableDocument(manifestItem.mediaType)) {
      continue;
    }

    chapterIdByPath.set(
      stripFragment(resolveZipHref(opfDirectoryPath, manifestItem.href)),
      manifestItem.id || `chapter-${index + 1}`,
    );
  }

  return chapterIdByPath;
}

async function buildTocEntries(
  zip: JSZip,
  opfDirectoryPath: string,
  manifestItems: ManifestItem[],
  spine: XmlRecord | null,
) {
  const navEntries: TocEntry[] = [];
  const navItem = manifestItems.find((item) => item.properties.includes('nav'));

  if (navItem) {
    try {
      const navPath = resolveZipHref(opfDirectoryPath, navItem.href);
      const navDocument = await readZipText(zip, navPath);

      navEntries.push(...parseNavEntries(navDocument, navPath));
    } catch {
      // Ignore malformed navigation documents and fall back to chapter titles.
    }
  }

  if (navEntries.length > 0) {
    return navEntries;
  }

  const ncxId = typeof spine?.toc === 'string' ? spine.toc : '';
  const ncxItem = (ncxId ? manifestItems.find((item) => item.id === ncxId) : null)
    ?? manifestItems.find((item) => item.mediaType === 'application/x-dtbncx+xml');
  const ncxEntries: TocEntry[] = [];

  if (ncxItem) {
    try {
      const ncxPath = resolveZipHref(opfDirectoryPath, ncxItem.href);
      const ncxDocument = await readZipText(zip, ncxPath);

      ncxEntries.push(...parseNcxEntries(ncxDocument, ncxPath));
    } catch {
      // Ignore malformed NCX documents and fall back to chapter titles.
    }
  }

  return ncxEntries;
}

function parseNavEntries(markup: string, navPath: string) {
  const entries: TocEntry[] = [];
  const tocSections = [...markup.matchAll(/<nav\b[^>]*(?:epub:type|type)\s*=\s*(['"])toc\1[^>]*>([\s\S]*?)<\/nav>/gi)];
  const anchorPattern = /<a\b[^>]*href\s*=\s*(['"])(.*?)\1[^>]*>([\s\S]*?)<\/a>/gi;

  for (const section of tocSections) {
    const tocMarkup = section[2] ?? '';

    for (const match of tocMarkup.matchAll(anchorPattern)) {
      const href = match[2]?.trim();
      const title = stripMarkupToText(match[3] ?? '');

      if (!href || !title) {
        continue;
      }

      entries.push({
        path: stripFragment(resolveZipHref(path.posix.dirname(navPath), href)),
        title,
      });
    }
  }

  return dedupeTocEntries(entries);
}

function parseNcxEntries(markup: string, ncxPath: string) {
  const document = parseXmlRecord(markup);
  const ncx = getRecord(document.ncx) ?? getRecord(document);
  const entries: TocEntry[] = [];
  const navMap = getRecord(ncx?.navMap);

  collectNcxEntries(asArray(navMap?.navPoint), path.posix.dirname(ncxPath), entries);
  return dedupeTocEntries(entries);
}

function collectNcxEntries(points: unknown[], basePath: string, entries: TocEntry[]) {
  for (const point of points) {
    const navPoint = getRecord(point);

    if (!navPoint) {
      continue;
    }

    const content = getRecord(navPoint.content);
    const title = readNavLabelText(navPoint.navLabel);

    if (typeof content?.src === 'string' && title) {
      entries.push({
        path: stripFragment(resolveZipHref(basePath, content.src)),
        title,
      });
    }

    collectNcxEntries(asArray(navPoint.navPoint), basePath, entries);
  }
}

function dedupeTocEntries(entries: TocEntry[]) {
  const seenPaths = new Set<string>();

  return entries.filter((entry) => {
    if (seenPaths.has(entry.path)) {
      return false;
    }

    seenPaths.add(entry.path);
    return true;
  });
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

function extractParagraphsFromMarkup(
  bookId: string,
  documentPath: string,
  markup: string,
  chapterIdByPath: Map<string, string>,
) {
  const document = preserveOrderXmlParser.parse(markup) as OrderedXmlNode[];
  const bodyNodes = findTagChildren(document, 'body') ?? document;
  return collectParagraphHtml(bookId, documentPath, bodyNodes, chapterIdByPath);
}

function collectParagraphHtml(
  bookId: string,
  documentPath: string,
  nodes: OrderedXmlNode[],
  chapterIdByPath: Map<string, string>,
) {
  const paragraphs: string[] = [];
  let inlineBuffer = '';

  const flushInlineBuffer = () => {
    if (!hasReadableHtml(inlineBuffer)) {
      inlineBuffer = '';
      return;
    }

    paragraphs.push(inlineBuffer.trim());
    inlineBuffer = '';
  };

  for (const node of nodes) {
    const tagName = getOrderedNodeTagName(node);

    if (!tagName) {
      continue;
    }

    if (tagName === '#text') {
      inlineBuffer += renderTextNode(String(node['#text'] ?? ''));
      continue;
    }

    if (ignoredTags.has(tagName)) {
      continue;
    }

    if (tagName === 'br') {
      inlineBuffer += '<br />';
      continue;
    }

    if (paragraphTags.has(tagName) || paragraphHeadingTags.has(tagName)) {
      const inlinePrefix = takeAnchorOnlyInlineBuffer();

      flushInlineBuffer();
      const html = `${inlinePrefix}${renderNodeAnchorTargets(node)}${renderInlineNodes(
        bookId,
        documentPath,
        getOrderedNodeChildren(node, tagName),
        chapterIdByPath,
      )}`;

      if (hasReadableHtml(html)) {
        paragraphs.push(paragraphHeadingTags.has(tagName) ? renderReaderHeadingBlock(tagName, html) : html.trim());
      }

      continue;
    }

    if (containerTags.has(tagName)) {
      const inlinePrefix = `${takeAnchorOnlyInlineBuffer()}${renderNodeAnchorTargets(node)}`;

      flushInlineBuffer();
      const nestedParagraphs = collectParagraphHtml(
        bookId,
        documentPath,
        getOrderedNodeChildren(node, tagName),
        chapterIdByPath,
      );

      if (inlinePrefix) {
        if (nestedParagraphs.length > 0) {
          nestedParagraphs[0] = `${inlinePrefix}${nestedParagraphs[0]}`;
        } else {
          paragraphs.push(inlinePrefix);
        }
      }

      paragraphs.push(...nestedParagraphs);
      continue;
    }

    inlineBuffer += renderInlineNode(bookId, documentPath, node, chapterIdByPath);
  }

  flushInlineBuffer();
  return paragraphs;

  function takeAnchorOnlyInlineBuffer() {
    if (!isAnchorOnlyHtml(inlineBuffer)) {
      return '';
    }

    const anchorPrefix = inlineBuffer;
    inlineBuffer = '';
    return anchorPrefix;
  }
}

function renderReaderHeadingBlock(tagName: string, html: string) {
  return `<span class="reader-heading-source" data-reader-heading-level="${escapeHtmlAttribute(tagName.slice(1))}">${html.trim()}</span>`;
}

function markLeadingChapterTitleParagraph(paragraphs: string[], chapterTitle: string) {
  const [firstParagraph, ...remainingParagraphs] = paragraphs;

  if (!firstParagraph || isReaderHeadingBlock(firstParagraph)) {
    return paragraphs;
  }

  if (!hasMatchingReaderHeadingText(firstParagraph, chapterTitle)) {
    return paragraphs;
  }

  return [renderReaderHeadingBlock('h2', firstParagraph), ...remainingParagraphs];
}

function hasMatchingReaderHeadingText(html: string, chapterTitle: string) {
  const paragraphText = normalizeReaderHeadingText(stripMarkupToText(stripRubyAnnotationHtml(html)));
  const titleText = normalizeReaderHeadingText(chapterTitle);

  return paragraphText.length > 0 && paragraphText === titleText;
}

function normalizeReaderHeadingText(value: string) {
  return value
    .normalize('NFKC')
    .replace(/[\s\p{P}\p{S}]+/gu, '');
}

function stripRubyAnnotationHtml(value: string) {
  return value
    .replace(/<rt\b[^>]*>[\s\S]*?<\/rt>/gi, '')
    .replace(/<rp\b[^>]*>[\s\S]*?<\/rp>/gi, '');
}

function isReaderHeadingBlock(value: string) {
  return /^<span class="reader-heading-source" data-reader-heading-level="[1-6]">[\s\S]*<\/span>$/.test(value.trim());
}

function renderInlineNodes(
  bookId: string,
  documentPath: string,
  nodes: OrderedXmlNode[],
  chapterIdByPath: Map<string, string>,
) {
  return nodes.map((node) => renderInlineNode(bookId, documentPath, node, chapterIdByPath)).join('');
}

function renderInlineNode(
  bookId: string,
  documentPath: string,
  node: OrderedXmlNode,
  chapterIdByPath: Map<string, string>,
): string {
  const tagName = getOrderedNodeTagName(node);

  if (!tagName) {
    return '';
  }

  if (tagName === '#text') {
    return renderTextNode(String(node['#text'] ?? ''));
  }

  if (ignoredTags.has(tagName)) {
    return '';
  }

  if (tagName === 'br') {
    return '<br />';
  }

  const children = getOrderedNodeChildren(node, tagName);
  const renderedChildren = renderInlineNodes(bookId, documentPath, children, chapterIdByPath);

  if (tagName === 'img' || tagName === 'image') {
    return renderImageNode(bookId, documentPath, node);
  }

  if (tagName === 'a') {
    return renderAnchorNode(documentPath, node, renderedChildren, chapterIdByPath);
  }

  if (inlineTags.has(tagName)) {
    if (tagName === 'wbr') {
      return '<wbr />';
    }

    return `${renderNodeAnchorTargets(node)}<${tagName}>${renderedChildren}</${tagName}>`;
  }

  if (paragraphTags.has(tagName) || paragraphHeadingTags.has(tagName) || containerTags.has(tagName)) {
    return `${renderNodeAnchorTargets(node)}${renderedChildren}`;
  }

  return renderedChildren;
}

function renderTextNode(value: string) {
  const normalizedValue = value
    .replace(/\r/g, '')
    .replace(/\s+/g, ' ')
    .replace(/\u00a0/g, ' ');

  return escapeHtml(normalizedValue);
}

function renderImageNode(bookId: string, documentPath: string, node: OrderedXmlNode) {
  const attributes = getOrderedNodeAttributes(node);
  const rawSource = firstString(attributes['@_src'], attributes['@_href'], attributes['@_xlink:href']);

  if (!rawSource) {
    return '';
  }

  const resourcePath = stripFragment(resolveZipHref(path.posix.dirname(documentPath), rawSource));
  const source = buildReaderResourceUrl(bookId, resourcePath);
  const alt = escapeHtml(firstString(attributes['@_alt'], attributes['@_title']) ?? '');
  const originalClassName = firstString(attributes['@_class']) ?? '';
  const imageClassName = getReaderImageClassName(originalClassName);

  return `<img src="${escapeHtml(source)}" alt="${alt}"${imageClassName ? ` class="${imageClassName}"` : ''} />`;
}

function renderAnchorNode(
  documentPath: string,
  node: OrderedXmlNode,
  renderedChildren: string,
  chapterIdByPath: Map<string, string>,
) {
  const attributes = getOrderedNodeAttributes(node);
  const rawHref = firstString(attributes['@_href'], attributes['@_xlink:href']);
  const anchorTargets = renderNodeAnchorTargets(node);

  if (!rawHref) {
    return `${anchorTargets}${renderedChildren}`;
  }

  const linkAttributes = buildReaderLinkAttributes(documentPath, rawHref, chapterIdByPath);

  if (!linkAttributes) {
    return `${anchorTargets}${renderedChildren}`;
  }

  return `${anchorTargets}<a${linkAttributes}>${renderedChildren}</a>`;
}

function buildReaderLinkAttributes(
  documentPath: string,
  rawHref: string,
  chapterIdByPath: Map<string, string>,
) {
  if (isExternalHref(rawHref)) {
    return ` href="${escapeHtmlAttribute(rawHref)}" target="_blank" rel="noreferrer noopener"`;
  }

  const target = resolveReaderHrefTarget(documentPath, rawHref, chapterIdByPath);

  if (!target) {
    return null;
  }

  return [
    ` href="${escapeHtmlAttribute(target.fragment ? `#${target.fragment}` : '#')}"`,
    ' class="reader-link"',
    target.chapterId ? ` data-reader-target-chapter="${escapeHtmlAttribute(target.chapterId)}"` : '',
    target.fragment ? ` data-reader-target-fragment="${escapeHtmlAttribute(target.fragment)}"` : '',
  ].join('');
}

function resolveReaderHrefTarget(
  documentPath: string,
  rawHref: string,
  chapterIdByPath: Map<string, string>,
) {
  const [hrefPath, hrefFragment] = splitHrefFragment(rawHref);

  if (!hrefPath) {
    return {
      chapterId: chapterIdByPath.get(stripFragment(documentPath)) ?? '',
      fragment: hrefFragment,
    };
  }

  const targetPath = stripFragment(resolveZipHref(path.posix.dirname(documentPath), hrefPath));
  const targetChapterId = chapterIdByPath.get(targetPath);

  if (!targetChapterId) {
    return null;
  }

  return {
    chapterId: targetChapterId,
    fragment: hrefFragment,
  };
}

function splitHrefFragment(rawHref: string): [string, string] {
  const [hrefPath = '', ...fragmentParts] = safeDecodeUri(rawHref).split('#');
  return [hrefPath, safeDecodeUriComponent(fragmentParts.join('#'))];
}

function renderNodeAnchorTargets(node: OrderedXmlNode) {
  return renderAnchorTargets(getOrderedNodeAttributes(node));
}

function renderAnchorTargets(attributes: Record<string, unknown>) {
  const anchorNames = Array.from(new Set([
    firstString(attributes['@_id']) ?? '',
    firstString(attributes['@_name']) ?? '',
  ].filter(Boolean)));

  return anchorNames
    .map((anchorName) =>
      `<span id="${escapeHtmlAttribute(anchorName)}" class="reader-anchor-target"></span>`)
    .join('');
}

function getOrderedNodeTagName(node: OrderedXmlNode) {
  return Object.keys(node).find((key) => key !== ':@') ?? null;
}

function getOrderedNodeChildren(node: OrderedXmlNode, tagName: string) {
  const value = node[tagName];
  return Array.isArray(value) ? (value as OrderedXmlNode[]) : [];
}

function getOrderedNodeAttributes(node: OrderedXmlNode) {
  const value = node[':@'];

  if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }

  return {};
}

function findTagChildren(nodes: OrderedXmlNode[], tagName: string): OrderedXmlNode[] | null {
  for (const node of nodes) {
    const nodeTagName = getOrderedNodeTagName(node);

    if (!nodeTagName) {
      continue;
    }

    if (nodeTagName === tagName) {
      return getOrderedNodeChildren(node, nodeTagName);
    }

    if (nodeTagName === '#text' || ignoredTags.has(nodeTagName)) {
      continue;
    }

    const children = getOrderedNodeChildren(node, nodeTagName);

    if (children.length === 0) {
      continue;
    }

    const nestedChildren = findTagChildren(children, tagName);

    if (nestedChildren) {
      return nestedChildren;
    }
  }

  return null;
}

function hasReadableHtml(value: string) {
  return stripMarkupToText(value).length > 0 || /<img\b/i.test(value);
}

function isAnchorOnlyHtml(value: string) {
  return value.length > 0 && stripReaderAnchorTargets(value).trim().length === 0;
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeHtmlAttribute(value: string) {
  return escapeHtml(value).replace(/"/g, '&quot;');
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

function safeDecodeUriComponent(value: string) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function stripFragment(value: string) {
  return value.replace(/#.*$/, '');
}

function stripReaderAnchorTargets(value: string) {
  return value.replace(/<span\b[^>]*class="reader-anchor-target"[^>]*><\/span>/g, '');
}

function buildReaderResourceUrl(bookId: string, resourcePath: string) {
  const searchParams = new URLSearchParams({path: resourcePath});
  return `/api/books/${encodeURIComponent(bookId)}/resource?${searchParams.toString()}`;
}

function getReaderImageClassName(originalClassName: string) {
  const classNames = originalClassName.split(/\s+/).filter(Boolean);

  if (classNames.includes('gaiji')) {
    return 'reader-image-inline';
  }

  if (classNames.includes('fit')) {
    return 'reader-image-block';
  }

  return 'reader-image-block';
}

function guessContentType(resourcePath: string) {
  const extension = path.posix.extname(resourcePath).toLowerCase();

  switch (extension) {
    case '.avif':
      return 'image/avif';
    case '.gif':
      return 'image/gif';
    case '.jpeg':
    case '.jpg':
      return 'image/jpeg';
    case '.png':
      return 'image/png';
    case '.svg':
      return 'image/svg+xml';
    case '.webp':
      return 'image/webp';
    default:
      return 'application/octet-stream';
  }
}

function firstString(...values: unknown[]) {
  for (const value of values) {
    if (typeof value === 'string' && value.length > 0) {
      return value;
    }
  }

  return null;
}

function isExternalHref(value: string) {
  return /^(https?:|mailto:|tel:)/i.test(value);
}

type XmlRecord = Record<string, unknown>;
type OrderedXmlNode = Record<string, unknown>;
