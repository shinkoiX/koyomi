import path from 'node:path';

import JSZip from 'jszip';

import {
  extractDocumentTitle,
  extractParagraphsFromMarkup,
  markLeadingChapterTitleParagraph,
} from './epubChapterHtml.js';
import type {ManifestItem, ParsedChapter, SpineItemRef, TocEntry, XmlRecord} from './epubReaderTypes.js';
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
import {ReaderBookUnavailableError} from '../readerErrors.js';

export async function readEpubChapters(
  bookId: string,
  zip: JSZip,
  fallbackTitle: string,
  resourceVersion: string,
): Promise<ParsedChapter[]> {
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
      resourceVersion,
    );
  }

  return readTocGroupedChapters({
    bookId,
    fallbackTitle,
    manifestById,
    opfDirectoryPath,
    spineItems,
    tocEntries,
    resourceVersion,
    zip,
  });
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

async function readTocGroupedChapters(input: {
  bookId: string;
  fallbackTitle: string;
  manifestById: Map<string, ManifestItem>;
  opfDirectoryPath: string;
  spineItems: SpineItemRef[];
  tocEntries: TocEntry[];
  resourceVersion: string;
  zip: JSZip;
}) {
  const tocEntryByPath = new Map<string, TocEntry>();

  for (const tocEntry of input.tocEntries) {
    if (!tocEntryByPath.has(tocEntry.path)) {
      tocEntryByPath.set(tocEntry.path, tocEntry);
    }
  }

  const chapterIdByPath = buildTocChapterIdByPath(
    input.opfDirectoryPath,
    input.manifestById,
    input.spineItems,
    tocEntryByPath,
  );
  const chapters: ParsedChapter[] = [];
  let currentChapter: ParsedChapter | null = null;
  let frontMatterParagraphs: string[] = [];

  for (const [index, spineItem] of input.spineItems.entries()) {
    const manifestItem = input.manifestById.get(spineItem.itemIdRef);

    if (!canReadManifestItem(manifestItem)) {
      continue;
    }

    const chapterZipPath = resolveZipHref(input.opfDirectoryPath, manifestItem.href);
    const chapterMarkup = await readZipText(input.zip, chapterZipPath);
    const paragraphs = extractParagraphsFromMarkup(
      input.bookId,
      chapterZipPath,
      chapterMarkup,
      chapterIdByPath,
      input.resourceVersion,
    );
    const chapterPath = stripFragment(chapterZipPath);
    const tocEntry = tocEntryByPath.get(chapterPath) ?? null;

    if (paragraphs.length === 0) {
      continue;
    }

    if (tocEntry?.isMajorTitle) {
      continue;
    }

    if (tocEntry) {
      if (frontMatterParagraphs.length > 0) {
        chapters.push({
          id: 'front-matter',
          order: chapters.length + 1,
          paragraphs: frontMatterParagraphs,
          title: input.fallbackTitle,
        });
        frontMatterParagraphs = [];
      }

      if (currentChapter) {
        chapters.push(currentChapter);
      }

      currentChapter = {
        id: manifestItem.id || `chapter-${index + 1}`,
        majorTitle: tocEntry.majorTitle,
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
      title: input.fallbackTitle,
    });
  }

  if (currentChapter) {
    chapters.push(currentChapter);
  }

  return chapters.length > 0 ? chapters : [buildEmptyFallbackChapter(input.fallbackTitle)];
}

async function readSpineAsStandaloneChapters(
  bookId: string,
  zip: JSZip,
  opfDirectoryPath: string,
  manifestById: Map<string, ManifestItem>,
  spineItems: SpineItemRef[],
  fallbackTitle: string,
  chapterIdByPath: Map<string, string>,
  resourceVersion: string,
) {
  const chapters: ParsedChapter[] = [];

  for (const [index, spineItem] of spineItems.entries()) {
    const manifestItem = manifestById.get(spineItem.itemIdRef);

    if (!canReadManifestItem(manifestItem)) {
      continue;
    }

    const chapterZipPath = resolveZipHref(opfDirectoryPath, manifestItem.href);
    const chapterMarkup = await readZipText(zip, chapterZipPath);
    const paragraphs = extractParagraphsFromMarkup(
      bookId,
      chapterZipPath,
      chapterMarkup,
      chapterIdByPath,
      resourceVersion,
    );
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

  return chapters.length > 0 ? chapters : [buildEmptyFallbackChapter(fallbackTitle)];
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

    if (!canReadManifestItem(manifestItem)) {
      continue;
    }

    const chapterPath = stripFragment(resolveZipHref(opfDirectoryPath, manifestItem.href));
    const tocEntry = tocEntryByPath.get(chapterPath);

    if (tocEntry) {
      if (tocEntry.isMajorTitle) {
        continue;
      }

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

    if (!canReadManifestItem(manifestItem)) {
      continue;
    }

    chapterIdByPath.set(
      stripFragment(resolveZipHref(opfDirectoryPath, manifestItem.href)),
      manifestItem.id || `chapter-${index + 1}`,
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

function buildEmptyFallbackChapter(fallbackTitle: string): ParsedChapter {
  return {
    id: 'chapter-1',
    order: 1,
    paragraphs: [`${fallbackTitle} does not include readable paragraph content yet.`],
    title: fallbackTitle,
  };
}
