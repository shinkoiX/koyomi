import type {ReaderAppearanceSettings} from '@/features/reader/config/appearanceSettings';
import {
  buildVerticalPageChapterHtml,
  getVerticalPageContentStyle,
} from '@/features/reader/models/readerVerticalPageHtml';
import {
  createVerticalPaginator,
  type VerticalPaginator,
} from '@/features/reader/models/verticalPaginator';

const paginationFrameBudgetMs = 12;
const paginationFrameDelayMs = 16;
const retainedLayoutEntryLimit = 3;

export interface ReaderVerticalLayoutChapter {
  bookId: string;
  chapterId: string;
  chapterParagraphs: string[];
  chapterTitle: string;
}

export interface ReaderVerticalLayoutInput {
  chapter: ReaderVerticalLayoutChapter;
  pageHeight: number;
  pageWidth: number;
  readerAppearanceSettings: ReaderAppearanceSettings;
}

export interface ReaderVerticalLayoutSnapshot {
  chapterId: string;
  isComplete: boolean;
  isPending: boolean;
  key: string;
  pages: string[];
}

interface ReaderVerticalLayoutEntry {
  chapterId: string;
  isComplete: boolean;
  key: string;
  lastUsed: number;
  pages: string[];
  paginator: VerticalPaginator | null;
  timer: number | null;
}

export interface ReaderVerticalLayoutCache {
  dispose: () => void;
  ensure: (input: ReaderVerticalLayoutInput, options?: {
    minimumPageCount?: number;
    onChange?: () => void;
  }) => ReaderVerticalLayoutSnapshot;
  getKey: (input: ReaderVerticalLayoutInput) => string;
  trim: (retainedKeys: Set<string>) => void;
}

export function createReaderVerticalLayoutCache(): ReaderVerticalLayoutCache {
  const entries = new Map<string, ReaderVerticalLayoutEntry>();
  let usageClock = 0;

  function ensure(
    input: ReaderVerticalLayoutInput,
    options: {
      minimumPageCount?: number;
      onChange?: () => void;
    } = {},
  ): ReaderVerticalLayoutSnapshot {
    const key = getReaderVerticalLayoutKey(input);
    let entry = entries.get(key);

    if (!entry) {
      entry = createEntry(key, input, ++usageClock);
      entries.set(key, entry);
    } else {
      entry.lastUsed = ++usageClock;
    }

    if (options.minimumPageCount !== undefined) {
      appendPagesUntil(entry, options.minimumPageCount);
    }

    schedulePagination(entry, options.onChange);
    return toSnapshot(entry);
  }

  function trim(retainedKeys: Set<string>) {
    for (const [key, entry] of entries) {
      if (retainedKeys.has(key)) {
        continue;
      }

      disposeEntry(entry);
      entries.delete(key);
    }

    while (entries.size > retainedLayoutEntryLimit) {
      const removableEntry = Array.from(entries.values())
        .sort((left, right) => left.lastUsed - right.lastUsed)[0];

      if (!removableEntry) {
        return;
      }

      disposeEntry(removableEntry);
      entries.delete(removableEntry.key);
    }
  }

  function dispose() {
    for (const entry of entries.values()) {
      disposeEntry(entry);
    }

    entries.clear();
  }

  return {
    dispose,
    ensure,
    getKey: getReaderVerticalLayoutKey,
    trim,
  };
}

function createEntry(
  key: string,
  input: ReaderVerticalLayoutInput,
  lastUsed: number,
): ReaderVerticalLayoutEntry {
  const contentStyle = getVerticalPageContentStyle(input.readerAppearanceSettings);
  const paginator = createVerticalPaginator(
    buildVerticalPageChapterHtml(
      input.chapter.chapterTitle,
      input.chapter.chapterParagraphs,
      input.readerAppearanceSettings,
    ),
    {
      fontFamily: String(contentStyle.fontFamily),
      fontSize: String(contentStyle.fontSize),
      letterSpacing: String(contentStyle.letterSpacing),
      lineHeight: contentStyle.lineHeight ?? 1.75,
      marginBottom: `${input.readerAppearanceSettings.verticalMarginBottom}rem`,
      marginLeft: `${input.readerAppearanceSettings.horizontalMarginLeft}rem`,
      marginRight: `${input.readerAppearanceSettings.horizontalMarginRight}rem`,
      marginTop: `${input.readerAppearanceSettings.verticalMarginTop}rem`,
    },
    input.pageWidth,
    input.pageHeight,
  );

  return {
    chapterId: input.chapter.chapterId,
    isComplete: false,
    key,
    lastUsed,
    pages: [],
    paginator,
    timer: null,
  };
}

function appendPagesUntil(entry: ReaderVerticalLayoutEntry, pageCount: number) {
  while (!entry.isComplete && entry.pages.length < pageCount) {
    appendNextPage(entry);
  }
}

function appendNextPage(entry: ReaderVerticalLayoutEntry) {
  if (!entry.paginator || entry.isComplete) {
    return false;
  }

  const page = entry.paginator.nextPage();

  if (page === null) {
    completeEntry(entry);
    return false;
  }

  entry.pages.push(page);

  if (entry.paginator.isDone()) {
    completeEntry(entry);
  }

  return true;
}

function schedulePagination(entry: ReaderVerticalLayoutEntry, onChange?: () => void) {
  if (entry.isComplete || entry.timer !== null) {
    return;
  }

  entry.timer = window.setTimeout(() => {
    entry.timer = null;
    const startedAt = performance.now();
    let didChange = false;

    do {
      didChange = appendNextPage(entry) || didChange;
    } while (!entry.isComplete && performance.now() - startedAt < paginationFrameBudgetMs);

    if (didChange || entry.isComplete) {
      onChange?.();
    }

    schedulePagination(entry, onChange);
  }, paginationFrameDelayMs);
}

function completeEntry(entry: ReaderVerticalLayoutEntry) {
  entry.isComplete = true;
  entry.paginator?.dispose();
  entry.paginator = null;

  if (entry.timer !== null) {
    window.clearTimeout(entry.timer);
    entry.timer = null;
  }
}

function disposeEntry(entry: ReaderVerticalLayoutEntry) {
  if (entry.timer !== null) {
    window.clearTimeout(entry.timer);
    entry.timer = null;
  }

  entry.paginator?.dispose();
  entry.paginator = null;
}

function toSnapshot(entry: ReaderVerticalLayoutEntry): ReaderVerticalLayoutSnapshot {
  return {
    chapterId: entry.chapterId,
    isComplete: entry.isComplete,
    isPending: !entry.isComplete,
    key: entry.key,
    pages: [...entry.pages],
  };
}

export function getReaderVerticalLayoutKey(input: ReaderVerticalLayoutInput) {
  return [
    input.chapter.bookId,
    input.chapter.chapterId,
    hashText([
      input.chapter.chapterTitle,
      ...input.chapter.chapterParagraphs,
    ].join('\n')),
    input.pageWidth,
    input.pageHeight,
    hashText(JSON.stringify(getLayoutAffectingSettings(input.readerAppearanceSettings))),
  ].join(':');
}

function getLayoutAffectingSettings(settings: ReaderAppearanceSettings) {
  return {
    fontFamily: settings.fontFamily,
    fontSize: settings.fontSize,
    horizontalMarginLeft: settings.horizontalMarginLeft,
    horizontalMarginRight: settings.horizontalMarginRight,
    letterSpacing: settings.letterSpacing,
    lineHeight: settings.lineHeight,
    paragraphSpacing: settings.paragraphSpacing,
    readingDirection: settings.readingDirection,
    readingMode: settings.readingMode,
    verticalMarginBottom: settings.verticalMarginBottom,
    verticalMarginTop: settings.verticalMarginTop,
  };
}

function hashText(value: string) {
  let hash = 2166136261;

  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }

  return (hash >>> 0).toString(36);
}
