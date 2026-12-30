import path from 'node:path';

import JSZip from 'jszip';

import {buildEpubBookStylesheet} from './epubBookStylesheet.js';
import {
  extractDocumentTitle,
  extractParagraphsFromMarkup,
  markLeadingChapterTitleParagraph,
} from './epubChapterHtml.js';
import {createEpubDocumentImageDimensionResolver} from './epubDocumentImageDimensions.js';
import {readTocGroupedChapters, readTocStructure} from './epubTocChapterReader.js';
import type {
  ManifestItem,
  ParsedChapter,
  ReadableSpineDocument,
  SpineItemRef,
  XmlRecord,
} from './epubReaderTypes.js';
import {buildTocEntries, isReadableDocument, mapManifestItem} from './epubTocParser.js';
import {
  asArray,
  findPackageDocumentPath,
  getRecord,
  parseXmlRecord,
  readZipText,
  resolveZipHref,
  stripFragment,
} from './epubXmlUtils.js';
import {buildReaderResourceUrl} from './readerHtmlLinks.js';
import {ReaderBookUnavailableError} from '../readerErrors.js';

export async function readEpubChapters(
  bookId: string,
  zip: JSZip,
  fallbackTitle: string,
  resourceVersion: string,
): Promise<ParsedChapter[]> {
  return (await readEpubReaderDocument(bookId, zip, fallbackTitle, resourceVersion)).chapters;
}

// Chapters plus the book's stylesheets scoped to the reader content.
export async function readEpubReaderDocument(
  bookId: string,
  zip: JSZip,
  fallbackTitle: string,
  resourceVersion: string,
): Promise<{bookStylesheet: string; chapters: ParsedChapter[]}> {
  const {documents, tocEntries} = await readEpubSpine(zip, createEpubDocumentImageDimensionResolver(zip));
  const bookStylesheet = await buildEpubBookStylesheet({
    documents,
    resolveResourceUrl: (resourcePath) => buildReaderResourceUrl(bookId, resourcePath, resourceVersion),
    zip,
  });
  const {embeddedFontFamilies} = bookStylesheet;
  const chapters = tocEntries.length === 0
    ? readSpineAsStandaloneChapters(bookId, documents, fallbackTitle, resourceVersion, embeddedFontFamilies)
    : readTocGroupedChapters({bookId, documents, embeddedFontFamilies, fallbackTitle, tocEntries, resourceVersion});

  return {bookStylesheet: bookStylesheet.css, chapters};
}

export async function readEpubChapterStructure(
  bookId: string,
  zip: JSZip,
  fallbackTitle: string,
  resourceVersion: string,
) {
  const {documents, tocEntries} = await readEpubSpine(zip);
  return tocEntries.length === 0
    ? readSpineAsStandaloneChapters(bookId, documents, fallbackTitle, resourceVersion)
    : readTocStructure({bookId, documents, fallbackTitle, tocEntries, resourceVersion});
}

type ImageResolver = ReturnType<typeof createEpubDocumentImageDimensionResolver>;

export async function readEpubSpine(zip: JSZip, resolveImages?: ImageResolver) {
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
  const documents = await readSpineDocuments(zip, opfDirectoryPath, manifestById, spineItems, resolveImages);
  return {documents, tocEntries};
}

export function selectChapter(chapters: ParsedChapter[], chapterId?: string) {
  if (chapterId) {
    const requestedChapter = chapters.find((chapter) => chapter.id === chapterId);

    if (requestedChapter) {
      return requestedChapter;
    }
  }

  return chapters[0];
}

function readSpineAsStandaloneChapters(
  bookId: string,
  documents: ReadableSpineDocument[],
  fallbackTitle: string,
  resourceVersion: string,
  embeddedFontFamilies?: ReadonlySet<string>,
) {
  const chapterIdByPath = buildStandaloneChapterIdByPath(documents);
  const chapters: ParsedChapter[] = [];

  for (const document of documents) {
    const paragraphs = extractParagraphsFromMarkup(
      bookId,
      document.path,
      document.markup,
      chapterIdByPath,
      resourceVersion,
      embeddedFontFamilies,
    );
    const documentTitle = extractDocumentTitle(document.markup);
    const title = documentTitle || `Chapter ${chapters.length + 1}`;

    if (paragraphs.length === 0) {
      continue;
    }

    chapters.push({
      implicitTitle: !documentTitle,
      sourceSpans: [{path: document.path, index: 0, length: paragraphs.length}],
      id: document.manifestItem.id || `chapter-${document.index + 1}`,
      order: chapters.length + 1,
      paragraphs: markLeadingChapterTitleParagraph(paragraphs, title),
      title,
    });
  }

  return chapters.length > 0 ? chapters : [buildEmptyFallbackChapter(fallbackTitle)];
}

async function readSpineDocuments(
  zip: JSZip,
  opfDirectoryPath: string,
  manifestById: Map<string, ManifestItem>,
  spineItems: SpineItemRef[],
  resolveImages?: ImageResolver,
) {
  const documents: ReadableSpineDocument[] = [];

  for (const [index, spineItem] of spineItems.entries()) {
    const manifestItem = manifestById.get(spineItem.itemIdRef);

    if (!canReadManifestItem(manifestItem)) {
      continue;
    }

    const documentPath = stripFragment(resolveZipHref(opfDirectoryPath, manifestItem.href));
    const markup = await readZipText(zip, documentPath);
    documents.push({
      index,
      manifestItem,
      markup: resolveImages ? await resolveImages(documentPath, markup) : markup,
      path: documentPath,
    });
  }

  return documents;
}

export function buildStandaloneChapterIdByPath(documents: ReadableSpineDocument[]) {
  const chapterIdByPath = new Map<string, string>();

  for (const document of documents) {
    chapterIdByPath.set(
      document.path,
      document.manifestItem.id || `chapter-${document.index + 1}`,
    );
  }

  return chapterIdByPath;
}

function canReadManifestItem(manifestItem: ManifestItem | undefined): manifestItem is ManifestItem {
  return Boolean(
    manifestItem &&
    !manifestItem.properties.includes('nav') &&
    isReadableDocument(manifestItem.mediaType),
  );
}

export function buildEmptyFallbackChapter(fallbackTitle: string): ParsedChapter {
  return {
    id: 'chapter-1',
    order: 1,
    paragraphs: [`${fallbackTitle} does not include readable paragraph content yet.`],
    title: fallbackTitle,
    bookTitleSuffix: '',
  };
}
