import type {MutableRefObject} from 'react';

import type {ReaderBookChaptersPayload, ReaderBookPayload} from '@/features/library/models/types';
import {estimateReaderTextBytes, extractReaderImageUrls} from '@/features/reader/models/cacheMetrics';
import {
  buildRetainedIndexSet,
  sortIndexesForEviction,
} from '@/features/reader/models/preloadScheduler';
import {loadTextReaderRoutePayload} from '@/features/reader/models/readerRoutePayloadCache';
import {libraryGateway} from '@/services/library/libraryGateway';
import type {ReaderDocumentGateway} from '@/services/library/readerGateway';

import type {AbortableReaderRequestCache} from './abortableReaderRequestCache';

const readerTextPreloadBatchLimit = 50;

export interface CachedChapterEntry {
  chapterId: string;
  chapterIndex: number;
  imageUrls: string[];
  payload: ReaderBookPayload;
  textBytes: number;
}

export async function preloadChapterTextCache(input: {
  bookId: string;
  cache: Map<string, CachedChapterEntry>;
  chapters: ReaderBookPayload['chapters'];
  currentChapterId: string;
  currentChapterIndex: number;
  generation: number;
  gateway?: ReaderDocumentGateway;
  inflightBatchChapterIds: Set<string>;
  maxTextBytes: number | null;
  onCacheChange: () => void;
  orderedIndexes: number[];
  retainedAheadCount: number;
  retainedBehindCount: number;
  signal: AbortSignal;
  staleGenerationRef: MutableRefObject<number>;
}) {
  while (
    !input.signal.aborted &&
    input.staleGenerationRef.current === input.generation &&
    !isBudgetReached(sumChapterCacheBytes(input.cache), input.maxTextBytes)
  ) {
    const chapterIds = input.orderedIndexes
      .map((chapterIndex) => input.chapters[chapterIndex]?.id)
      .filter((chapterId): chapterId is string => Boolean(chapterId))
      .filter((chapterId) => !input.cache.has(chapterId))
      .filter((chapterId) => !input.inflightBatchChapterIds.has(chapterId))
      .slice(0, readerTextPreloadBatchLimit);

    if (chapterIds.length === 0) {
      return;
    }

    for (const chapterId of chapterIds) {
      input.inflightBatchChapterIds.add(chapterId);
    }

    try {
      const batchPayload = await (input.gateway ?? libraryGateway).getReaderBookChapters(
        input.bookId,
        {chapterIds},
        {signal: input.signal},
      );

      if (input.signal.aborted || input.staleGenerationRef.current !== input.generation) {
        return;
      }

      for (const chapterContent of batchPayload.chapterContents) {
        if (input.staleGenerationRef.current !== input.generation) {
          return;
        }

        if (input.cache.has(chapterContent.chapterId)) {
          continue;
        }

        if (isBudgetReached(sumChapterCacheBytes(input.cache), input.maxTextBytes)) {
          return;
        }

        const nextEntry = createCachedChapterEntryFromContent(batchPayload, chapterContent);

        if (!canRetainTextEntry(input.cache, nextEntry, input.currentChapterId, input.maxTextBytes)) {
          return;
        }

        input.cache.set(nextEntry.chapterId, nextEntry);
        input.onCacheChange();
        trimChapterCache({
          cache: input.cache,
          chapters: input.chapters,
          currentChapterId: input.currentChapterId,
          currentChapterIndex: input.currentChapterIndex,
          maxTextBytes: input.maxTextBytes,
          retainedAheadCount: input.retainedAheadCount,
          retainedBehindCount: input.retainedBehindCount,
        });
      }
    } finally {
      for (const chapterId of chapterIds) {
        input.inflightBatchChapterIds.delete(chapterId);
      }
    }
  }
}

export function trimChapterCache(input: {
  cache: Map<string, CachedChapterEntry>;
  chapters: ReaderBookPayload['chapters'];
  currentChapterId: string;
  currentChapterIndex: number;
  maxTextBytes: number | null;
  retainedAheadCount: number;
  retainedBehindCount: number;
}) {
  const retainedIndexes = buildRetainedIndexSet(
    input.chapters.length,
    input.currentChapterIndex,
    input.retainedAheadCount,
    input.retainedBehindCount,
  );
  const retainedIds = new Set(Array.from(retainedIndexes, (chapterIndex) => input.chapters[chapterIndex]?.id).filter(Boolean));

  for (const [chapterId] of input.cache) {
    if (chapterId === input.currentChapterId || retainedIds.has(chapterId)) {
      continue;
    }

    input.cache.delete(chapterId);
  }

  if (input.maxTextBytes === null) {
    return;
  }

  while (sumChapterCacheBytes(input.cache) > input.maxTextBytes) {
    const removableEntry = findFarthestCachedChapter(input.cache, input.currentChapterId, input.currentChapterIndex);

    if (!removableEntry) {
      return;
    }

    input.cache.delete(removableEntry.chapterId);
  }
}

export async function getChapterEntry(
  bookId: string,
  chapterId: string | undefined,
  requests: AbortableReaderRequestCache<CachedChapterEntry>,
  gateway: ReaderDocumentGateway = libraryGateway,
  useRoutePayloadCache = true,
) {
  const requestKey = chapterId ?? '__default__';

  return requests.getOrCreate(requestKey, async (signal) => {
    const readerBook = useRoutePayloadCache
      ? await loadTextReaderRoutePayload(
        bookId,
        chapterId ?? null,
        () => gateway.getReaderBook(bookId, {chapterId, signal}),
      )
      : await gateway.getReaderBook(bookId, {chapterId, signal});

    return createCachedChapterEntry(readerBook);
  });
}

export function createCachedChapterEntry(readerBook: ReaderBookPayload): CachedChapterEntry {
  return {
    chapterId: readerBook.selectedChapterId,
    chapterIndex: readerBook.chapters.findIndex((chapter) => chapter.id === readerBook.selectedChapterId),
    imageUrls: extractReaderImageUrls(readerBook.chapterParagraphs),
    payload: readerBook,
    textBytes: estimateReaderTextBytes(readerBook),
  };
}

export function toBudgetBytes(limitInMegabytes: number) {
  if (limitInMegabytes === -1) {
    return null;
  }

  return limitInMegabytes * 1024 * 1024;
}

function createCachedChapterEntryFromContent(
  readerBook: ReaderBookChaptersPayload,
  chapterContent: ReaderBookChaptersPayload['chapterContents'][number],
): CachedChapterEntry {
  const payload: ReaderBookPayload = {
    author: readerBook.author,
    bookId: readerBook.bookId,
    chapterParagraphs: chapterContent.chapterParagraphs,
    chapters: readerBook.chapters,
    navigation: readerBook.navigation,
    contentRevision: readerBook.contentRevision,
    selectedChapterId: chapterContent.chapterId,
    selectedChapterTitle: chapterContent.chapterTitle,
    title: readerBook.title,
    bookStylesheet: readerBook.bookStylesheet,
  };

  return createCachedChapterEntry(payload);
}

function canRetainTextEntry(
  cache: Map<string, CachedChapterEntry>,
  nextEntry: CachedChapterEntry,
  currentChapterId: string,
  maxTextBytes: number | null,
) {
  if (nextEntry.chapterId === currentChapterId || maxTextBytes === null) {
    return true;
  }

  return sumChapterCacheBytes(cache) + nextEntry.textBytes <= maxTextBytes;
}

function findFarthestCachedChapter(
  cache: Map<string, CachedChapterEntry>,
  currentChapterId: string,
  currentChapterIndex: number,
) {
  const candidateIndexes = Array.from(cache.values())
    .filter((entry) => entry.chapterId !== currentChapterId)
    .map((entry) => entry.chapterIndex);
  const [selectedIndex] = sortIndexesForEviction(candidateIndexes, currentChapterIndex);

  if (selectedIndex === undefined) {
    return null;
  }

  return Array.from(cache.values()).find((entry) => entry.chapterIndex === selectedIndex) ?? null;
}

function sumChapterCacheBytes(cache: Map<string, CachedChapterEntry>) {
  let totalBytes = 0;

  for (const entry of cache.values()) {
    totalBytes += entry.textBytes;
  }

  return totalBytes;
}

function isBudgetReached(currentBytes: number, maxBytes: number | null) {
  return maxBytes !== null && currentBytes >= maxBytes;
}
