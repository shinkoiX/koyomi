import type {ReaderAppearanceSettings} from '@/features/reader/config/appearanceSettings';
import {
  buildReaderPageChapterHtml,
  getReaderPageContentStyle,
} from '@/features/reader/models/readerPageHtml';
import type {ReaderPageFlow} from '@/features/reader/models/readerPageFlow';
import {getReaderPageTurnMargins} from '@/features/reader/models/readerMargins';
import {
  createReaderPaginator,
  type ReaderPaginator,
} from '@/features/reader/models/readerPaginator';
import {
  getReaderPaginationPriorityRank,
  scheduleReaderPaginationTask,
  type ReaderPageLayoutPriority,
  type ReaderPaginationScheduledTask,
} from '@/features/reader/models/readerPaginationScheduler';

const retainedLayoutEntryLimit = 3;

export type {ReaderPageLayoutPriority} from '@/features/reader/models/readerPaginationScheduler';

export interface ReaderPageLayoutChapter {
  bookId: string;
  chapterId: string;
  chapterParagraphs: string[];
  chapterTitle: string;
}

export interface ReaderPageLayoutInput {
  chapter: ReaderPageLayoutChapter;
  flow: ReaderPageFlow;
  fontRevision?: number;
  pageHeight: number;
  pageWidth: number;
  readerAppearanceSettings: ReaderAppearanceSettings;
}

export interface ReaderPageLayoutSnapshot {
  chapterId: string;
  isComplete: boolean;
  isPending: boolean;
  key: string;
  pages: string[];
}

interface ReaderPageLayoutEntry {
  chapterId: string;
  isComplete: boolean;
  key: string;
  lastUsed: number;
  pages: string[];
  paginator: ReaderPaginator | null;
  scheduledTask: ReaderPaginationScheduledTask | null;
  scheduledTaskPriority: ReaderPageLayoutPriority | null;
}

export interface ReaderPageLayoutCache {
  dispose: () => void;
  ensure: (input: ReaderPageLayoutInput, options?: {
    minimumPageCount?: number;
    onChange?: () => void;
    priority?: ReaderPageLayoutPriority;
  }) => ReaderPageLayoutSnapshot;
  getKey: (input: ReaderPageLayoutInput) => string;
  trim: (retainedKeys: Set<string>) => void;
}

export function createReaderPageLayoutCache(): ReaderPageLayoutCache {
  const entries = new Map<string, ReaderPageLayoutEntry>();
  let usageClock = 0;

  function ensure(
    input: ReaderPageLayoutInput,
    options: {
      minimumPageCount?: number;
      onChange?: () => void;
      priority?: ReaderPageLayoutPriority;
    } = {},
  ): ReaderPageLayoutSnapshot {
    const key = getReaderPageLayoutKey(input);
    let entry = entries.get(key);

    if (!entry) {
      entry = createEntry(key, input, ++usageClock);
      entries.set(key, entry);
    } else {
      entry.lastUsed = ++usageClock;
    }

    if (options.minimumPageCount !== undefined) {
      appendRequestedPage(entry, options.minimumPageCount);
    }

    schedulePagination(entry, options.onChange, options.priority ?? 'normal');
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
    getKey: getReaderPageLayoutKey,
    trim,
  };
}

function createEntry(
  key: string,
  input: ReaderPageLayoutInput,
  lastUsed: number,
): ReaderPageLayoutEntry {
  const contentStyle = getReaderPageContentStyle(input.readerAppearanceSettings);
  const paginator = createReaderPaginator(
    input.flow,
    buildReaderPageChapterHtml(
      input.flow,
      input.chapter.chapterTitle,
      input.chapter.chapterParagraphs,
      input.readerAppearanceSettings,
    ),
    {
      fontFamily: String(contentStyle.fontFamily),
      fontSize: String(contentStyle.fontSize),
      letterSpacing: String(contentStyle.letterSpacing),
      lineHeight: contentStyle.lineHeight ?? 1.75,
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
    scheduledTask: null,
    scheduledTaskPriority: null,
  };
}

function appendRequestedPage(entry: ReaderPageLayoutEntry, pageCount: number) {
  if (!entry.isComplete && entry.pages.length < pageCount) {
    appendNextPage(entry);
  }
}

function appendNextPage(entry: ReaderPageLayoutEntry) {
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

function schedulePagination(
  entry: ReaderPageLayoutEntry,
  onChange?: () => void,
  priority: ReaderPageLayoutPriority = 'normal',
) {
  if (entry.isComplete) {
    return;
  }

  if (entry.scheduledTask !== null && entry.scheduledTaskPriority !== null) {
    if (
      getReaderPaginationPriorityRank(entry.scheduledTaskPriority)
      >= getReaderPaginationPriorityRank(priority)
    ) {
      return;
    }

    entry.scheduledTask.cancel();
    entry.scheduledTask = null;
    entry.scheduledTaskPriority = null;
  }

  entry.scheduledTaskPriority = priority;
  entry.scheduledTask = scheduleReaderPaginationTask(priority, (frameBudgetMs) => {
    entry.scheduledTask = null;
    entry.scheduledTaskPriority = null;
    const startedAt = performance.now();
    let didChange = false;

    do {
      didChange = appendNextPage(entry) || didChange;
    } while (!entry.isComplete && performance.now() - startedAt < frameBudgetMs);

    if (didChange || entry.isComplete) {
      onChange?.();
    }

    schedulePagination(entry, onChange, priority);
  });
}

function completeEntry(entry: ReaderPageLayoutEntry) {
  entry.isComplete = true;
  entry.paginator?.dispose();
  entry.paginator = null;

  if (entry.scheduledTask !== null) {
    entry.scheduledTask.cancel();
    entry.scheduledTask = null;
    entry.scheduledTaskPriority = null;
  }
}

function disposeEntry(entry: ReaderPageLayoutEntry) {
  if (entry.scheduledTask !== null) {
    entry.scheduledTask.cancel();
    entry.scheduledTask = null;
    entry.scheduledTaskPriority = null;
  }

  entry.paginator?.dispose();
  entry.paginator = null;
}

function toSnapshot(entry: ReaderPageLayoutEntry): ReaderPageLayoutSnapshot {
  return {
    chapterId: entry.chapterId,
    isComplete: entry.isComplete,
    isPending: !entry.isComplete,
    key: entry.key,
    pages: [...entry.pages],
  };
}

export function getReaderPageLayoutKey(input: ReaderPageLayoutInput) {
  return [
    input.chapter.bookId,
    input.chapter.chapterId,
    input.flow,
    input.fontRevision ?? 0,
    hashText([
      input.chapter.chapterTitle,
      ...input.chapter.chapterParagraphs,
    ].join('\n')),
    input.pageWidth,
    input.pageHeight,
    hashText(JSON.stringify(getLayoutAffectingSettings(input.readerAppearanceSettings, input.flow))),
  ].join(':');
}

function getLayoutAffectingSettings(settings: ReaderAppearanceSettings, flow: ReaderPageFlow) {
  const margins = getReaderPageTurnMargins(settings, flow);

  return {
    fontFamily: settings.fontFamily,
    fontSize: settings.fontSize,
    letterSpacing: settings.letterSpacing,
    lineHeight: settings.lineHeight,
    margins: {
      bottom: margins.bottom,
      left: margins.left,
      right: margins.right,
      top: margins.top,
    },
    paragraphSpacing: settings.paragraphSpacing,
    readingDirection: settings.readingDirection,
    readingMode: settings.readingMode,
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
