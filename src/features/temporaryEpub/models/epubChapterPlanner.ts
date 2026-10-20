import type {
  BrowserEpubChapter,
  BrowserEpubSpineDocument,
} from './browserEpubTypes';
import {
  buildBrowserEpubTargetKey,
  extractBrowserEpubChapterTitle,
  renderBrowserEpubChapterParagraphs,
} from './epubChapterRenderer';
import type {BrowserEpubNavigationEntry} from './epubNavigation';

interface PlannedBrowserEpubChapterStart {
  entry: BrowserEpubNavigationEntry;
  id: string;
  paragraphIndex: number;
}

interface PlannedBrowserEpubDocument {
  document: BrowserEpubSpineDocument;
  previewParagraphs: string[];
  skip: boolean;
  starts: PlannedBrowserEpubChapterStart[];
}

interface BrowserEpubChapterPlanInput {
  embeddedFontFamilies?: ReadonlySet<string>;
  fallbackTitle: string;
  navigationEntries: BrowserEpubNavigationEntry[];
  resourceUrls: Map<string, string>;
  spineDocuments: BrowserEpubSpineDocument[];
}

export function buildBrowserEpubChapters(input: BrowserEpubChapterPlanInput) {
  return input.navigationEntries.length > 0
    ? buildNavigationChapters(input)
    : buildSpineChapters(input.spineDocuments, input.resourceUrls, input.embeddedFontFamilies);
}

function buildSpineChapters(
  documents: BrowserEpubSpineDocument[],
  resourceUrls: Map<string, string>,
  embeddedFontFamilies?: ReadonlySet<string>,
) {
  const chapterIdByTarget = new Map(documents.map((document) => [
    buildBrowserEpubTargetKey(document.path),
    document.manifestItem.id || `chapter-${document.index + 1}`,
  ]));

  return documents.flatMap((document) => {
    const paragraphs = renderBrowserEpubChapterParagraphs({
      chapterIdByTarget,
      documentPath: document.path,
      embeddedFontFamilies,
      markup: document.markup,
      resourceUrls,
    });

    if (paragraphs.length === 0) {
      return [];
    }

    return [{
      id: chapterIdByTarget.get(document.path)!,
      order: document.index,
      paragraphs,
      title: extractBrowserEpubChapterTitle(document.markup) || `Chapter ${document.index + 1}`,
    }];
  });
}

function buildNavigationChapters(input: BrowserEpubChapterPlanInput) {
  const plans = buildNavigationDocumentPlans(
    input.spineDocuments,
    input.navigationEntries,
    input.resourceUrls,
  );
  const chapterIdByTarget = buildNavigationChapterTargets(plans);
  const chapters: BrowserEpubChapter[] = [];
  let currentChapter: BrowserEpubChapter | null = null;
  let frontMatterParagraphs: string[] = [];

  for (const plan of plans) {
    if (plan.skip) {
      continue;
    }

    const paragraphs = renderBrowserEpubChapterParagraphs({
      chapterIdByTarget,
      documentPath: plan.document.path,
      embeddedFontFamilies: input.embeddedFontFamilies,
      markup: plan.document.markup,
      resourceUrls: input.resourceUrls,
    });
    let paragraphIndex = 0;

    for (const start of plan.starts) {
      appendParagraphs(paragraphs.slice(paragraphIndex, start.paragraphIndex));
      beginChapter(start);
      paragraphIndex = start.paragraphIndex;
    }

    appendParagraphs(paragraphs.slice(paragraphIndex));
  }

  pushFrontMatter();
  pushCurrentChapter();
  return chapters.length > 0
    ? chapters
    : buildSpineChapters(input.spineDocuments, input.resourceUrls, input.embeddedFontFamilies);

  function appendParagraphs(paragraphs: string[]) {
    if (currentChapter) {
      currentChapter.paragraphs.push(...paragraphs);
    } else {
      frontMatterParagraphs.push(...paragraphs);
    }
  }

  function beginChapter(start: PlannedBrowserEpubChapterStart) {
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
      order: chapters.length,
      paragraphs: frontMatterParagraphs,
      title: input.fallbackTitle,
    });
    frontMatterParagraphs = [];
  }

  function pushCurrentChapter() {
    if (!currentChapter) {
      return;
    }

    currentChapter.order = chapters.length;
    chapters.push(currentChapter);
    currentChapter = null;
  }
}

function buildNavigationDocumentPlans(
  documents: BrowserEpubSpineDocument[],
  navigationEntries: BrowserEpubNavigationEntry[],
  resourceUrls: Map<string, string>,
) {
  const entriesByPath = new Map<string, BrowserEpubNavigationEntry[]>();

  for (const entry of navigationEntries) {
    const entries = entriesByPath.get(entry.path) ?? [];
    entries.push(entry);
    entriesByPath.set(entry.path, entries);
  }

  return documents.map<PlannedBrowserEpubDocument>((document) => {
    const previewParagraphs = renderBrowserEpubChapterParagraphs({
      chapterIdByTarget: new Map(),
      documentPath: document.path,
      markup: document.markup,
      resourceUrls,
    });
    const entries = entriesByPath.get(document.path) ?? [];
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
            id: buildNavigationChapterId(document, entry),
            paragraphIndex,
          }];
      })
      .sort((left, right) =>
        left.paragraphIndex - right.paragraphIndex || left.entryIndex - right.entryIndex)
      .map(({entryIndex: _entryIndex, ...start}) => start);

    return {document, previewParagraphs, skip, starts};
  });
}

function buildNavigationChapterTargets(plans: PlannedBrowserEpubDocument[]) {
  const chapterIdByTarget = new Map<string, string>();
  let currentChapterId = 'front-matter';

  for (const plan of plans) {
    if (plan.skip || plan.previewParagraphs.length === 0) {
      continue;
    }

    const startsByParagraph = new Map<number, PlannedBrowserEpubChapterStart[]>();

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
        chapterIdByTarget.set(
          buildBrowserEpubTargetKey(plan.document.path),
          currentChapterId,
        );
      }

      for (const anchor of readParagraphAnchorTargets(paragraph)) {
        chapterIdByTarget.set(
          buildBrowserEpubTargetKey(plan.document.path, anchor),
          currentChapterId,
        );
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

function readParagraphAnchorTargets(paragraph: string) {
  return Array.from(
    paragraph.matchAll(/<span id="([^"]+)" class="reader-anchor-target"><\/span>/g),
    (match) => decodeRenderedAttribute(match[1] ?? ''),
  );
}

function decodeRenderedAttribute(value: string) {
  return value
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&gt;/g, '>')
    .replace(/&lt;/g, '<')
    .replace(/&amp;/g, '&');
}

function buildNavigationChapterId(
  document: BrowserEpubSpineDocument,
  entry: BrowserEpubNavigationEntry,
) {
  const documentId = document.manifestItem.id || `chapter-${document.index + 1}`;
  return entry.fragment ? `${documentId}#${entry.fragment}` : documentId;
}
