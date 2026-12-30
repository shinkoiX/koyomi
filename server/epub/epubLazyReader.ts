import type JSZip from 'jszip';

import {buildEpubBookStylesheet} from './epubBookStylesheet.js';
import {
  extractDocumentTitle,
  extractParagraphsFromMarkup,
  markLeadingChapterTitleParagraph,
} from './epubChapterHtml.js';
import {
  buildEmptyFallbackChapter,
  buildStandaloneChapterIdByPath,
  readEpubSpine,
} from './epubChapterReader.js';
import {createEpubDocumentImageDimensionResolver} from './epubDocumentImageDimensions.js';
import type {ParsedChapter, ReadableSpineDocument} from './epubReaderTypes.js';
import {
  buildChapterIdByTarget,
  buildDocumentPlans,
  type PlannedChapterStart,
  type PlannedSpineDocument,
} from './epubTocChapterReader.js';
import {buildReaderResourceUrl} from './readerHtmlLinks.js';
import type {LazyNovelChapterSummary, LazyNovelReaderDocument} from '../novels/novelFormatTypes.js';

interface ChapterDocumentSlice {
  document: ReadableSpineDocument;
  endParagraphIndex?: number;
  startParagraphIndex: number;
}

interface LazyChapterBlueprint {
  summary: LazyNovelChapterSummary;
  slices: ChapterDocumentSlice[];
  fallbackParagraphs?: string[];
  isFrontMatter?: boolean;
}

export async function openLazyEpubReaderDocument(
  bookId: string,
  zip: JSZip,
  fallbackTitle: string,
  resourceVersion: string,
): Promise<LazyNovelReaderDocument> {
  const {documents, tocEntries} = await readEpubSpine(zip);
  const bookStylesheet = await buildEpubBookStylesheet({
    documents,
    resolveResourceUrl: (resourcePath) => buildReaderResourceUrl(bookId, resourcePath, resourceVersion),
    zip,
  });
  const {embeddedFontFamilies} = bookStylesheet;
  const resolveImages = createEpubDocumentImageDimensionResolver(zip);

  const {blueprints, chapterIdByTarget} = tocEntries.length === 0
    ? buildStandaloneBlueprints(bookId, documents, fallbackTitle, resourceVersion)
    : buildTocBlueprints(bookId, documents, fallbackTitle, resourceVersion, tocEntries);

  const renderedDocumentParagraphs = new Map<string, Promise<string[]>>();
  const resolvedChapters = new Map<string, Promise<ParsedChapter>>();
  const blueprintById = new Map(blueprints.map((blueprint) => [blueprint.summary.id, blueprint]));

  function getDocumentParagraphs(document: ReadableSpineDocument): Promise<string[]> {
    const cacheKey = `${document.index}:${document.path}`;
    const existing = renderedDocumentParagraphs.get(cacheKey);
    if (existing !== undefined) {
      return existing;
    }

    const promise = (async () => {
      const markupWithDimensions = await resolveImages(document.path, document.markup);
      return extractParagraphsFromMarkup(
        bookId,
        document.path,
        markupWithDimensions,
        chapterIdByTarget,
        resourceVersion,
        embeddedFontFamilies,
      );
    })();

    renderedDocumentParagraphs.set(cacheKey, promise);
    return promise;
  }

  function resolveBlueprint(blueprint: LazyChapterBlueprint): Promise<ParsedChapter> {
    const existing = resolvedChapters.get(blueprint.summary.id);
    if (existing !== undefined) {
      return existing;
    }

    const promise = (async (): Promise<ParsedChapter> => {
      if (blueprint.fallbackParagraphs) {
        return {
          ...blueprint.summary,
          paragraphs: blueprint.fallbackParagraphs,
        };
      }

      const rawParagraphs: string[] = [];
      const sourceSpans: NonNullable<ParsedChapter['sourceSpans']> = [];

      for (const slice of blueprint.slices) {
        const docParagraphs = await getDocumentParagraphs(slice.document);
        const sliced = docParagraphs.slice(slice.startParagraphIndex, slice.endParagraphIndex);
        if (sliced.length === 0) continue;
        sourceSpans.push({
          index: rawParagraphs.length,
          length: sliced.length,
          path: slice.document.path,
        });
        rawParagraphs.push(...sliced);
      }

      const paragraphs = blueprint.isFrontMatter
        ? rawParagraphs
        : markLeadingChapterTitleParagraph(rawParagraphs, blueprint.summary.title);

      return {
        ...blueprint.summary,
        paragraphs,
        sourceSpans,
      };
    })();

    resolvedChapters.set(blueprint.summary.id, promise);
    return promise;
  }

  const chapterSummaries = blueprints.map((blueprint) => blueprint.summary);

  return {
    bookStylesheet: bookStylesheet.css,
    chapterSummaries,
    resolveChapter(chapterId?: string) {
      const target = (chapterId ? blueprintById.get(chapterId) : undefined) ?? blueprints[0];
      return resolveBlueprint(target);
    },
    resolveChapters(chapterIds: string[]) {
      const targets = chapterIds
        .map((id) => blueprintById.get(id))
        .filter((blueprint): blueprint is LazyChapterBlueprint => blueprint !== undefined);
      return Promise.all(targets.map(resolveBlueprint));
    },
  };
}

function buildStandaloneBlueprints(
  bookId: string,
  documents: ReadableSpineDocument[],
  fallbackTitle: string,
  resourceVersion: string,
) {
  const chapterIdByTarget = buildStandaloneChapterIdByPath(documents);
  const blueprints: LazyChapterBlueprint[] = [];

  for (const document of documents) {
    const previewParagraphs = extractParagraphsFromMarkup(
      bookId,
      document.path,
      document.markup,
      new Map(),
      resourceVersion,
    );

    if (previewParagraphs.length === 0) {
      continue;
    }

    const documentTitle = extractDocumentTitle(document.markup);
    const title = documentTitle || `Chapter ${blueprints.length + 1}`;
    blueprints.push({
      slices: [{document, startParagraphIndex: 0}],
      summary: {
        id: document.manifestItem.id || `chapter-${document.index + 1}`,
        implicitTitle: !documentTitle,
        order: blueprints.length + 1,
        title,
      },
    });
  }

  if (blueprints.length === 0) {
    const fallback = buildEmptyFallbackChapter(fallbackTitle);
    blueprints.push({
      fallbackParagraphs: fallback.paragraphs,
      slices: [],
      summary: {
        bookTitleSuffix: fallback.bookTitleSuffix,
        id: fallback.id,
        order: fallback.order,
        title: fallback.title,
      },
    });
  }

  return {blueprints, chapterIdByTarget};
}

function buildTocBlueprints(
  bookId: string,
  documents: ReadableSpineDocument[],
  fallbackTitle: string,
  resourceVersion: string,
  tocEntries: Parameters<typeof buildDocumentPlans>[0]['tocEntries'],
) {
  const plans = buildDocumentPlans({bookId, documents, resourceVersion, tocEntries});
  const chapterIdByTarget = buildChapterIdByTarget(plans);
  const blueprints = groupBlueprintPlans(fallbackTitle, plans);
  return {blueprints, chapterIdByTarget};
}

function groupBlueprintPlans(
  fallbackTitle: string,
  plans: PlannedSpineDocument[],
): LazyChapterBlueprint[] {
  const blueprints: LazyChapterBlueprint[] = [];
  let current: LazyChapterBlueprint | null = null;
  let frontSlices: ChapterDocumentSlice[] = [];

  for (const plan of plans) {
    if (plan.skip || plan.previewParagraphs.length === 0) {
      continue;
    }

    let paragraphIndex = 0;

    for (const start of plan.starts) {
      appendSlice(plan.document, paragraphIndex, start.paragraphIndex);
      beginChapter(start);
      paragraphIndex = start.paragraphIndex;
    }

    appendSlice(plan.document, paragraphIndex, undefined);
  }

  pushFrontMatter();
  pushCurrent();

  if (blueprints.length === 0) {
    const fallback = buildEmptyFallbackChapter(fallbackTitle);
    blueprints.push({
      fallbackParagraphs: fallback.paragraphs,
      slices: [],
      summary: {
        bookTitleSuffix: fallback.bookTitleSuffix,
        id: fallback.id,
        order: fallback.order,
        title: fallback.title,
      },
    });
  }

  return blueprints;

  function appendSlice(
    document: ReadableSpineDocument,
    startParagraphIndex: number,
    endParagraphIndex: number | undefined,
  ) {
    if (endParagraphIndex !== undefined && endParagraphIndex <= startParagraphIndex) {
      return;
    }

    const slice: ChapterDocumentSlice = {document, endParagraphIndex, startParagraphIndex};
    if (current) {
      current.slices.push(slice);
    } else {
      frontSlices.push(slice);
    }
  }

  function beginChapter(start: PlannedChapterStart) {
    pushFrontMatter();
    pushCurrent();
    current = {
      slices: [],
      summary: {
        id: start.id,
        majorTitle: start.entry.majorTitle,
        order: 0,
        title: start.entry.title,
      },
    };
  }

  function pushFrontMatter() {
    if (frontSlices.length === 0) return;
    blueprints.push({
      isFrontMatter: true,
      slices: frontSlices,
      summary: {
        bookTitleSuffix: '',
        id: 'front-matter',
        order: blueprints.length + 1,
        title: fallbackTitle,
      },
    });
    frontSlices = [];
  }

  function pushCurrent() {
    if (!current) return;
    current.summary.order = blueprints.length + 1;
    blueprints.push(current);
    current = null;
  }
}
