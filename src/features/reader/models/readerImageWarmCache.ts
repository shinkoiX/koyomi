import type {MutableRefObject} from 'react';

import type {ReaderBookPayload} from '@/features/library/models/types';
import {estimateDecodedImageBytes} from '@/features/reader/models/cacheMetrics';
import {
  buildRetainedReaderChapterIndexSet,
  sortReaderIndexesForEviction,
} from '@/features/reader/models/preloadScheduler';

import type {CachedChapterEntry} from './readerChapterCache';

const readerImageWarmChapterBatchLimit = 50;

interface WarmedImageEntry {
  estimatedBytes: number;
  image: HTMLImageElement;
  url: string;
}

export interface WarmedChapterEntry {
  chapterId: string;
  chapterIndex: number;
  images: WarmedImageEntry[];
  totalBytes: number;
}

export async function preloadChapterImages(input: {
  cache: Map<string, WarmedChapterEntry>;
  chapterCache: Map<string, CachedChapterEntry>;
  chapters: ReaderBookPayload['chapters'];
  currentChapterId: string;
  currentChapterIndex: number;
  generation: number;
  maxImageBytes: number | null;
  orderedIndexes: number[];
  retainedAheadCount: number;
  retainedBehindCount: number;
  staleGenerationRef: MutableRefObject<number>;
}) {
  const chapterIds = input.orderedIndexes
    .map((chapterIndex) => input.chapters[chapterIndex]?.id)
    .filter((chapterId): chapterId is string => Boolean(chapterId))
    .filter((chapterId) => chapterId !== input.currentChapterId)
    .filter((chapterId) => !input.cache.has(chapterId))
    .filter((chapterId) => input.chapterCache.has(chapterId));

  for (let startIndex = 0; startIndex < chapterIds.length; startIndex += readerImageWarmChapterBatchLimit) {
    if (input.staleGenerationRef.current !== input.generation) {
      return;
    }

    if (isBudgetReached(sumWarmedImageBytes(input.cache), input.maxImageBytes)) {
      return;
    }

    const batchChapterIds = chapterIds.slice(startIndex, startIndex + readerImageWarmChapterBatchLimit);
    const warmedChapterEntries = await Promise.all(
      batchChapterIds.map((chapterId) => {
        const nextEntry = input.chapterCache.get(chapterId);

        return nextEntry
          ? warmChapterImages(nextEntry, input.maxImageBytes, input.cache, input.staleGenerationRef, input.generation)
          : Promise.resolve(null);
      }),
    );

    if (input.staleGenerationRef.current !== input.generation) {
      for (const warmedChapterEntry of warmedChapterEntries) {
        if (warmedChapterEntry) {
          releaseWarmedChapter(warmedChapterEntry);
        }
      }

      return;
    }

    for (const warmedChapterEntry of warmedChapterEntries) {
      if (!warmedChapterEntry) {
        continue;
      }

      if (input.cache.has(warmedChapterEntry.chapterId)) {
        releaseWarmedChapter(warmedChapterEntry);
        continue;
      }

      if (!canRetainWarmedEntry(input.cache, warmedChapterEntry, input.currentChapterId, input.maxImageBytes)) {
        releaseWarmedChapter(warmedChapterEntry);
        releaseWarmedChapters(warmedChapterEntries.slice(warmedChapterEntries.indexOf(warmedChapterEntry) + 1));
        return;
      }

      input.cache.set(warmedChapterEntry.chapterId, warmedChapterEntry);
      trimWarmedImageCache({
        cache: input.cache,
        chapters: input.chapters,
        currentChapterId: input.currentChapterId,
        currentChapterIndex: input.currentChapterIndex,
        maxImageBytes: input.maxImageBytes,
        retainedAheadCount: input.retainedAheadCount,
        retainedBehindCount: input.retainedBehindCount,
      });

      if (isBudgetReached(sumWarmedImageBytes(input.cache), input.maxImageBytes)) {
        releaseWarmedChapters(warmedChapterEntries.slice(warmedChapterEntries.indexOf(warmedChapterEntry) + 1));
        return;
      }
    }
  }
}

export function trimWarmedImageCache(input: {
  cache: Map<string, WarmedChapterEntry>;
  chapters: ReaderBookPayload['chapters'];
  currentChapterId: string;
  currentChapterIndex: number;
  maxImageBytes: number | null;
  retainedAheadCount: number;
  retainedBehindCount: number;
}) {
  const retainedIndexes = buildRetainedReaderChapterIndexSet(
    input.chapters.length,
    input.currentChapterIndex,
    input.retainedAheadCount,
    input.retainedBehindCount,
  );
  const retainedIds = new Set(Array.from(retainedIndexes, (chapterIndex) => input.chapters[chapterIndex]?.id).filter(Boolean));

  for (const [chapterId, warmedChapter] of input.cache) {
    if (chapterId === input.currentChapterId || retainedIds.has(chapterId)) {
      continue;
    }

    releaseWarmedChapter(warmedChapter);
    input.cache.delete(chapterId);
  }

  if (input.maxImageBytes === null) {
    return;
  }

  while (sumWarmedImageBytes(input.cache) > input.maxImageBytes) {
    const removableEntry = findFarthestWarmedChapter(input.cache, input.currentChapterId, input.currentChapterIndex);

    if (!removableEntry) {
      return;
    }

    releaseWarmedChapter(removableEntry);
    input.cache.delete(removableEntry.chapterId);
  }
}

export function releaseAllWarmedImages(cache: Map<string, WarmedChapterEntry>) {
  for (const warmedChapterEntry of cache.values()) {
    releaseWarmedChapter(warmedChapterEntry);
  }
}

function canRetainWarmedEntry(
  cache: Map<string, WarmedChapterEntry>,
  nextEntry: WarmedChapterEntry,
  currentChapterId: string,
  maxImageBytes: number | null,
) {
  if (nextEntry.chapterId === currentChapterId || maxImageBytes === null) {
    return true;
  }

  return sumWarmedImageBytes(cache) + nextEntry.totalBytes <= maxImageBytes;
}

async function warmChapterImages(
  chapterEntry: CachedChapterEntry,
  maxImageBytes: number | null,
  warmedImages: Map<string, WarmedChapterEntry>,
  staleGenerationRef: MutableRefObject<number>,
  generation: number,
) {
  if (chapterEntry.imageUrls.length === 0) {
    return {
      chapterId: chapterEntry.chapterId,
      chapterIndex: chapterEntry.chapterIndex,
      images: [],
      totalBytes: 0,
    } satisfies WarmedChapterEntry;
  }

  const warmedChapterEntry: WarmedChapterEntry = {
    chapterId: chapterEntry.chapterId,
    chapterIndex: chapterEntry.chapterIndex,
    images: [],
    totalBytes: 0,
  };

  for (const imageUrl of chapterEntry.imageUrls) {
    if (staleGenerationRef.current !== generation) {
      releaseWarmedChapter(warmedChapterEntry);
      return null;
    }

    const warmedImage = await warmImage(imageUrl);

    if (staleGenerationRef.current !== generation) {
      if (warmedImage) {
        releaseWarmedImage(warmedImage);
      }

      releaseWarmedChapter(warmedChapterEntry);
      return null;
    }

    if (!warmedImage) {
      continue;
    }

    if (maxImageBytes !== null && sumWarmedImageBytes(warmedImages) + warmedChapterEntry.totalBytes + warmedImage.estimatedBytes > maxImageBytes) {
      releaseWarmedImage(warmedImage);

      if (warmedChapterEntry.images.length > 0) {
        return warmedChapterEntry;
      }

      return null;
    }

    warmedChapterEntry.images.push(warmedImage);
    warmedChapterEntry.totalBytes += warmedImage.estimatedBytes;
  }

  return warmedChapterEntry;
}

function warmImage(url: string) {
  return new Promise<WarmedImageEntry | null>((resolve) => {
    const image = new Image();

    image.onload = () => {
      resolve({
        estimatedBytes: estimateDecodedImageBytes(image),
        image,
        url,
      });
    };
    image.onerror = () => {
      releaseImageElement(image);
      resolve(null);
    };
    image.src = url;
  });
}

function findFarthestWarmedChapter(
  cache: Map<string, WarmedChapterEntry>,
  currentChapterId: string,
  currentChapterIndex: number,
) {
  const candidateIndexes = Array.from(cache.values())
    .filter((entry) => entry.chapterId !== currentChapterId)
    .map((entry) => entry.chapterIndex);
  const [selectedIndex] = sortReaderIndexesForEviction(candidateIndexes, currentChapterIndex);

  if (selectedIndex === undefined) {
    return null;
  }

  return Array.from(cache.values()).find((entry) => entry.chapterIndex === selectedIndex) ?? null;
}

function sumWarmedImageBytes(cache: Map<string, WarmedChapterEntry>) {
  let totalBytes = 0;

  for (const entry of cache.values()) {
    totalBytes += entry.totalBytes;
  }

  return totalBytes;
}

function isBudgetReached(currentBytes: number, maxBytes: number | null) {
  return maxBytes !== null && currentBytes >= maxBytes;
}

function releaseWarmedChapter(warmedChapterEntry: WarmedChapterEntry) {
  for (const warmedImage of warmedChapterEntry.images) {
    releaseWarmedImage(warmedImage);
  }
}

function releaseWarmedChapters(warmedChapterEntries: Array<WarmedChapterEntry | null>) {
  for (const warmedChapterEntry of warmedChapterEntries) {
    if (warmedChapterEntry) {
      releaseWarmedChapter(warmedChapterEntry);
    }
  }
}

function releaseWarmedImage(warmedImage: WarmedImageEntry) {
  releaseImageElement(warmedImage.image);
}

function releaseImageElement(image: HTMLImageElement) {
  image.onload = null;
  image.onerror = null;
  image.src = '';
}
