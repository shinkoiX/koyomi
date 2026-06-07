import {useCallback, useEffect, useRef, useState, type MutableRefObject} from 'react';

import type {ReaderBookChaptersPayload, ReaderBookPayload, ReaderCacheSettings} from '@/features/library/models/types';
import {readerCacheSettingsDefaults} from '@/features/reader/config/cacheSettings';
import {estimateDecodedImageBytes, estimateReaderTextBytes, extractReaderImageUrls} from '@/features/reader/models/cacheMetrics';
import {
  buildReaderPreloadIndexSequence,
  buildRetainedReaderChapterIndexSet,
  sortReaderIndexesForEviction,
} from '@/features/reader/models/preloadScheduler';
import {messages} from '@/i18n';
import {libraryGateway} from '@/services/library/libraryGateway';

const readerTextPreloadBatchLimit = 50;
const readerImageWarmChapterBatchLimit = 50;

interface UseReaderViewModelOptions {
  bookId: string;
  enabled: boolean;
  initialChapterId?: string | null;
}

interface CachedChapterEntry {
  chapterId: string;
  chapterIndex: number;
  imageUrls: string[];
  payload: ReaderBookPayload;
  textBytes: number;
}

interface WarmedImageEntry {
  estimatedBytes: number;
  image: HTMLImageElement;
  url: string;
}

interface WarmedChapterEntry {
  chapterId: string;
  chapterIndex: number;
  images: WarmedImageEntry[];
  totalBytes: number;
}

interface ReaderViewModel {
  goToChapter: (chapterId: string) => void;
  isReaderCacheSettingsReady: boolean;
  isReaderLoading: boolean;
  readerData: ReaderBookPayload | null;
  readerError: string | null;
  retryReader: () => void;
}

export function useReaderViewModel({bookId, enabled, initialChapterId}: UseReaderViewModelOptions): ReaderViewModel {
  const [activeChapterId, setActiveChapterId] = useState<string | null>(null);
  const [isReaderCacheSettingsReady, setIsReaderCacheSettingsReady] = useState(false);
  const [isReaderLoading, setIsReaderLoading] = useState(true);
  const [readerCacheSettings, setReaderCacheSettings] = useState<ReaderCacheSettings>(readerCacheSettingsDefaults);
  const [readerData, setReaderData] = useState<ReaderBookPayload | null>(null);
  const [readerError, setReaderError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);
  const chapterCacheRef = useRef(new Map<string, CachedChapterEntry>());
  const inflightBatchChapterIdsRef = useRef(new Set<string>());
  const inflightChapterRequestsRef = useRef(new Map<string, Promise<CachedChapterEntry>>());
  const preloadGenerationRef = useRef(0);
  const warmedImagesRef = useRef(new Map<string, WarmedChapterEntry>());

  useEffect(() => {
    preloadGenerationRef.current += 1;
    chapterCacheRef.current.clear();
    inflightBatchChapterIdsRef.current.clear();
    inflightChapterRequestsRef.current.clear();
    releaseAllWarmedImages(warmedImagesRef.current);
    warmedImagesRef.current.clear();
    setActiveChapterId(initialChapterId ?? null);
    setIsReaderCacheSettingsReady(!enabled);
    setIsReaderLoading(enabled);
    setReaderCacheSettings(readerCacheSettingsDefaults);
    setReaderData(null);
    setReaderError(null);
    setRetryKey(0);
  }, [bookId, enabled, initialChapterId]);

  useEffect(() => {
    if (!enabled) {
      return;
    }

    let isCancelled = false;

    async function loadReaderCacheSettings() {
      try {
        const nextSettings = await libraryGateway.getReaderCacheSettings();

        if (isCancelled) {
          return;
        }

        setReaderCacheSettings(nextSettings);
      } catch {
        if (isCancelled) {
          return;
        }

        setReaderCacheSettings(readerCacheSettingsDefaults);
      } finally {
        if (!isCancelled) {
          setIsReaderCacheSettingsReady(true);
        }
      }
    }

    void loadReaderCacheSettings();

    return () => {
      isCancelled = true;
    };
  }, [enabled]);

  useEffect(() => {
    if (!enabled) {
      return;
    }

    let isCancelled = false;

    async function loadActiveChapter() {
      const requestedChapterId = activeChapterId ?? undefined;
      const cachedEntry = requestedChapterId ? chapterCacheRef.current.get(requestedChapterId) ?? null : null;

      if (cachedEntry) {
        setReaderData(cachedEntry.payload);
        setReaderError(null);
        setIsReaderLoading(false);
        return;
      }

      setIsReaderLoading(true);
      setReaderError(null);

      try {
        const nextEntry = await getChapterEntry(bookId, requestedChapterId, inflightChapterRequestsRef.current);

        if (isCancelled) {
          return;
        }

        chapterCacheRef.current.set(nextEntry.chapterId, nextEntry);
        setReaderData(nextEntry.payload);

        if (requestedChapterId && requestedChapterId !== nextEntry.chapterId) {
          setActiveChapterId(nextEntry.chapterId);
        }
      } catch (loadError) {
        if (isCancelled) {
          return;
        }

        setReaderError(getErrorMessage(loadError));
      } finally {
        if (!isCancelled) {
          setIsReaderLoading(false);
        }
      }
    }

    void loadActiveChapter();

    return () => {
      isCancelled = true;
    };
  }, [activeChapterId, bookId, enabled, retryKey]);

  useEffect(() => {
    if (!enabled || !readerData || !isReaderCacheSettingsReady) {
      return;
    }

    const currentChapterIndex = readerData.chapters.findIndex((chapter) => chapter.id === readerData.selectedChapterId);

    if (currentChapterIndex < 0) {
      return;
    }

    const currentEntry = chapterCacheRef.current.get(readerData.selectedChapterId) ?? createCachedChapterEntry(readerData);
    chapterCacheRef.current.set(currentEntry.chapterId, currentEntry);

    trimChapterCache({
      cache: chapterCacheRef.current,
      chapters: readerData.chapters,
      currentChapterId: readerData.selectedChapterId,
      currentChapterIndex,
      maxTextBytes: toBudgetBytes(readerCacheSettings.textCacheLimitMb),
      retainedAheadCount: readerCacheSettings.preloadAheadChapterCount,
      retainedBehindCount: readerCacheSettings.preloadBehindChapterCount,
    });
    trimWarmedImageCache({
      cache: warmedImagesRef.current,
      chapters: readerData.chapters,
      currentChapterId: readerData.selectedChapterId,
      currentChapterIndex,
      maxImageBytes: toBudgetBytes(readerCacheSettings.imageCacheLimitMb),
      retainedAheadCount: readerCacheSettings.imageWarmAheadChapterCount,
      retainedBehindCount: readerCacheSettings.imageKeepBehindChapterCount,
    });

    const generation = ++preloadGenerationRef.current;
    const textPreloadIndexes = buildReaderPreloadIndexSequence(
      readerData.chapters.length,
      currentChapterIndex,
      readerCacheSettings.preloadAheadChapterCount,
      readerCacheSettings.preloadBehindChapterCount,
    );
    const imagePreloadIndexes = buildReaderPreloadIndexSequence(
      readerData.chapters.length,
      currentChapterIndex,
      readerCacheSettings.imageWarmAheadChapterCount,
      readerCacheSettings.imageKeepBehindChapterCount,
    );

    void preloadChapterTextCache({
      bookId,
      cache: chapterCacheRef.current,
      chapters: readerData.chapters,
      currentChapterId: readerData.selectedChapterId,
      currentChapterIndex,
      generation,
      inflightBatchChapterIds: inflightBatchChapterIdsRef.current,
      maxTextBytes: toBudgetBytes(readerCacheSettings.textCacheLimitMb),
      orderedIndexes: textPreloadIndexes,
      retainedAheadCount: readerCacheSettings.preloadAheadChapterCount,
      retainedBehindCount: readerCacheSettings.preloadBehindChapterCount,
      staleGenerationRef: preloadGenerationRef,
    }).then(() => {
      if (preloadGenerationRef.current !== generation) {
        return undefined;
      }

      return preloadChapterImages({
        cache: warmedImagesRef.current,
        chapterCache: chapterCacheRef.current,
        chapters: readerData.chapters,
        currentChapterId: readerData.selectedChapterId,
        currentChapterIndex,
        generation,
        maxImageBytes: toBudgetBytes(readerCacheSettings.imageCacheLimitMb),
        orderedIndexes: imagePreloadIndexes,
        retainedAheadCount: readerCacheSettings.imageWarmAheadChapterCount,
        retainedBehindCount: readerCacheSettings.imageKeepBehindChapterCount,
        staleGenerationRef: preloadGenerationRef,
      });
    }).catch(() => undefined);
  }, [bookId, enabled, isReaderCacheSettingsReady, readerCacheSettings, readerData]);

  useEffect(() => () => {
    preloadGenerationRef.current += 1;
    releaseAllWarmedImages(warmedImagesRef.current);
    warmedImagesRef.current.clear();
    chapterCacheRef.current.clear();
    inflightBatchChapterIdsRef.current.clear();
    inflightChapterRequestsRef.current.clear();
  }, []);

  const goToChapter = useCallback((chapterId: string) => {
    setActiveChapterId(chapterId);
    setReaderError(null);
  }, []);

  function retryReader() {
    preloadGenerationRef.current += 1;

    if (readerData) {
      chapterCacheRef.current.delete(readerData.selectedChapterId);
    } else if (activeChapterId) {
      chapterCacheRef.current.delete(activeChapterId);
    }

    setRetryKey((current) => current + 1);
  }

  return {
    goToChapter,
    isReaderCacheSettingsReady,
    isReaderLoading,
    readerData,
    readerError,
    retryReader,
  };
}

async function preloadChapterTextCache(input: {
  bookId: string;
  cache: Map<string, CachedChapterEntry>;
  chapters: ReaderBookPayload['chapters'];
  currentChapterId: string;
  currentChapterIndex: number;
  generation: number;
  inflightBatchChapterIds: Set<string>;
  maxTextBytes: number | null;
  orderedIndexes: number[];
  retainedAheadCount: number;
  retainedBehindCount: number;
  staleGenerationRef: MutableRefObject<number>;
}) {
  while (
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
      const batchPayload = await libraryGateway.getReaderBookChapters(input.bookId, {chapterIds});

      if (input.staleGenerationRef.current !== input.generation) {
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

async function preloadChapterImages(input: {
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

function trimChapterCache(input: {
  cache: Map<string, CachedChapterEntry>;
  chapters: ReaderBookPayload['chapters'];
  currentChapterId: string;
  currentChapterIndex: number;
  maxTextBytes: number | null;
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

function trimWarmedImageCache(input: {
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

async function getChapterEntry(
  bookId: string,
  chapterId: string | undefined,
  inflightRequests: Map<string, Promise<CachedChapterEntry>>,
) {
  const requestKey = chapterId ?? '__default__';
  const inflightRequest = inflightRequests.get(requestKey);

  if (inflightRequest) {
    return inflightRequest;
  }

  const request = libraryGateway.getReaderBook(bookId, {chapterId})
    .then((readerBook) => createCachedChapterEntry(readerBook))
    .finally(() => {
      inflightRequests.delete(requestKey);
    });

  inflightRequests.set(requestKey, request);
  return request;
}

function createCachedChapterEntry(readerBook: ReaderBookPayload): CachedChapterEntry {
  return {
    chapterId: readerBook.selectedChapterId,
    chapterIndex: readerBook.chapters.findIndex((chapter) => chapter.id === readerBook.selectedChapterId),
    imageUrls: extractReaderImageUrls(readerBook.chapterParagraphs),
    payload: readerBook,
    textBytes: estimateReaderTextBytes(readerBook),
  };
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
    selectedChapterId: chapterContent.chapterId,
    selectedChapterTitle: chapterContent.chapterTitle,
    title: readerBook.title,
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

function findFarthestCachedChapter(
  cache: Map<string, CachedChapterEntry>,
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

function sumChapterCacheBytes(cache: Map<string, CachedChapterEntry>) {
  let totalBytes = 0;

  for (const entry of cache.values()) {
    totalBytes += entry.textBytes;
  }

  return totalBytes;
}

function sumWarmedImageBytes(cache: Map<string, WarmedChapterEntry>) {
  let totalBytes = 0;

  for (const entry of cache.values()) {
    totalBytes += entry.totalBytes;
  }

  return totalBytes;
}

function toBudgetBytes(limitInMegabytes: number) {
  if (limitInMegabytes === -1) {
    return null;
  }

  return limitInMegabytes * 1024 * 1024;
}

function isBudgetReached(currentBytes: number, maxBytes: number | null) {
  return maxBytes !== null && currentBytes >= maxBytes;
}

function releaseAllWarmedImages(cache: Map<string, WarmedChapterEntry>) {
  for (const warmedChapterEntry of cache.values()) {
    releaseWarmedChapter(warmedChapterEntry);
  }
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

function getErrorMessage(error: unknown) {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  return messages.common.requestFailed;
}
