import {
  extractParagraphsFromMarkup,
  markLeadingChapterTitleParagraph,
} from './epubChapterHtml.js';
import type {ParsedChapter, ReadableSpineDocument, TocEntry} from './epubReaderTypes.js';
import {buildReaderTargetKey} from './readerHtmlLinks.js';

export interface PlannedChapterStart {
  entry: TocEntry;
  id: string;
  paragraphIndex: number;
}

export interface PlannedSpineDocument {
  document: ReadableSpineDocument;
  previewParagraphs: string[];
  skip: boolean;
  starts: PlannedChapterStart[];
}

interface TocInput {
  bookId: string;
  documents: ReadableSpineDocument[];
  embeddedFontFamilies?: ReadonlySet<string>;
  fallbackTitle: string;
  resourceVersion: string;
  tocEntries: TocEntry[];
}

// The planning pass already locates every fragment. Indexing needs no second render for links or fonts.
export function readTocStructure(input: TocInput) {
  return groupChapters(input.fallbackTitle, buildDocumentPlans(input), (plan) => plan.previewParagraphs);
}

export function readTocGroupedChapters(input: TocInput) {
  const plans = buildDocumentPlans(input);
  const chapterIdByTarget = buildChapterIdByTarget(plans);
  return groupChapters(input.fallbackTitle, plans, ({document}) => extractParagraphsFromMarkup(
    input.bookId, document.path, document.markup, chapterIdByTarget, input.resourceVersion, input.embeddedFontFamilies,
  ));
}

function groupChapters(
  fallbackTitle: string,
  plans: PlannedSpineDocument[],
  paragraphsFor: (plan: PlannedSpineDocument) => string[],
) {
  const chapters: ParsedChapter[] = [];
  let currentChapter: ParsedChapter | null = null;
  let frontMatterParagraphs: string[] = [];
  let frontSpans: NonNullable<ParsedChapter['sourceSpans']> = [];

  for (const plan of plans) {
    if (plan.skip) {
      continue;
    }

    const paragraphs = paragraphsFor(plan);

    if (paragraphs.length === 0) {
      continue;
    }

    let paragraphIndex = 0;

    for (const start of plan.starts) {
      appendParagraphs(plan.document.path, paragraphs.slice(paragraphIndex, start.paragraphIndex));
      beginChapter(start);
      paragraphIndex = start.paragraphIndex;
    }

    appendParagraphs(plan.document.path, paragraphs.slice(paragraphIndex));
  }

  pushFrontMatter();
  pushCurrentChapter();

  return chapters.length > 0 ? chapters : [buildEmptyFallbackChapter(fallbackTitle)];

  function appendParagraphs(path: string, paragraphs: string[]) {
    if (!paragraphs.length) return;
    const index = currentChapter?.paragraphs.length ?? frontMatterParagraphs.length;
    const spans = currentChapter ? (currentChapter.sourceSpans ??= []) : frontSpans;
    spans.push({path, index, length: paragraphs.length});
    if (currentChapter) {
      currentChapter.paragraphs.push(...paragraphs);
    } else {
      frontMatterParagraphs.push(...paragraphs);
    }
  }

  function beginChapter(start: PlannedChapterStart) {
    pushFrontMatter();
    pushCurrentChapter();
    currentChapter = {
      id: start.id,
      majorTitle: start.entry.majorTitle,
      order: 0,
      paragraphs: [],
      title: start.entry.title,
    };
  }

  function pushFrontMatter() {
    if (frontMatterParagraphs.length === 0) {
      return;
    }

    chapters.push({
      id: 'front-matter',
      sourceSpans: frontSpans,
      order: chapters.length + 1,
      paragraphs: frontMatterParagraphs,
      title: fallbackTitle,
      bookTitleSuffix: '',
    });
    frontMatterParagraphs = [];
    frontSpans = [];
  }

  function pushCurrentChapter() {
    if (!currentChapter) {
      return;
    }

    currentChapter.order = chapters.length + 1;
    currentChapter.paragraphs = markLeadingChapterTitleParagraph(
      currentChapter.paragraphs,
      currentChapter.title,
    );
    chapters.push(currentChapter);
    currentChapter = null;
  }
}

export function buildDocumentPlans(input: {
  bookId: string;
  documents: ReadableSpineDocument[];
  resourceVersion: string;
  tocEntries: TocEntry[];
}) {
  const tocEntriesByPath = new Map<string, TocEntry[]>();

  for (const entry of input.tocEntries) {
    const entries = tocEntriesByPath.get(entry.path) ?? [];
    entries.push(entry);
    tocEntriesByPath.set(entry.path, entries);
  }

  return input.documents.map((document) => {
    const previewParagraphs = extractParagraphsFromMarkup(
      input.bookId,
      document.path,
      document.markup,
      new Map(),
      input.resourceVersion,
    );
    const entries = tocEntriesByPath.get(document.path) ?? [];
    const skip = entries.length > 0 && entries.every((entry) => entry.isMajorTitle);
    const starts = entries
      .flatMap((entry, entryIndex) => {
        if (entry.isMajorTitle) {
          return [];
        }

        const paragraphIndex = findChapterStartParagraph(previewParagraphs, entry.fragment);
        return paragraphIndex === null
          ? []
          : [{
            entry,
            entryIndex,
            id: buildChapterId(document, entry),
            paragraphIndex,
          }];
      })
      .sort((left, right) => left.paragraphIndex - right.paragraphIndex || left.entryIndex - right.entryIndex)
      .map(({entryIndex: _entryIndex, ...start}) => start);

    return {document, previewParagraphs, skip, starts};
  });
}

export function buildChapterIdByTarget(plans: PlannedSpineDocument[]) {
  const chapterIdByTarget = new Map<string, string>();
  let currentChapterId = 'front-matter';

  for (const plan of plans) {
    if (plan.skip || plan.previewParagraphs.length === 0) {
      continue;
    }

    const startsByParagraph = new Map<number, PlannedChapterStart[]>();

    for (const start of plan.starts) {
      const starts = startsByParagraph.get(start.paragraphIndex) ?? [];
      starts.push(start);
      startsByParagraph.set(start.paragraphIndex, starts);
    }

    for (const [paragraphIndex, paragraph] of plan.previewParagraphs.entries()) {
      for (const start of startsByParagraph.get(paragraphIndex) ?? []) {
        currentChapterId = start.id;
      }

      if (paragraphIndex === 0) {
        chapterIdByTarget.set(buildReaderTargetKey(plan.document.path), currentChapterId);
      }

      for (const anchor of readParagraphAnchorTargets(paragraph)) {
        chapterIdByTarget.set(buildReaderTargetKey(plan.document.path, anchor), currentChapterId);
      }
    }
  }

  return chapterIdByTarget;
}

function findChapterStartParagraph(paragraphs: string[], fragment?: string) {
  if (!fragment) {
    return 0;
  }

  for (const [paragraphIndex, paragraph] of paragraphs.entries()) {
    if (readParagraphAnchorTargets(paragraph).includes(fragment)) {
      return paragraphIndex;
    }
  }

  return null;
}

export function readParagraphAnchorTargets(paragraph: string) {
  return Array.from(
    paragraph.matchAll(/<span id="([^"]+)" class="reader-anchor-target"><\/span>/g),
    (match) => decodeRenderedAttribute(match[1] ?? ''),
  );
}

function decodeRenderedAttribute(value: string) {
  return value
    .replace(/&quot;/g, '"')
    .replace(/&gt;/g, '>')
    .replace(/&lt;/g, '<')
    .replace(/&amp;/g, '&');
}

function buildChapterId(document: ReadableSpineDocument, entry: TocEntry) {
  const documentId = document.manifestItem.id || `chapter-${document.index + 1}`;
  return entry.fragment ? `${documentId}#${entry.fragment}` : documentId;
}

function buildEmptyFallbackChapter(fallbackTitle: string): ParsedChapter {
  return {
    id: 'chapter-1',
    order: 1,
    paragraphs: [`${fallbackTitle} does not include readable paragraph content yet.`],
    title: fallbackTitle,
    bookTitleSuffix: '',
  };
}
