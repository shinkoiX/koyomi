import {useCallback, useEffect, useRef, useState, type MutableRefObject} from 'react';

import type {ReaderBookPayload, ReaderCacheSettings} from '@/features/library/models/types';
import {readerCacheSettingsDefaults} from '@/features/reader/config/cacheSettings';
import {estimateDecodedImageBytes, estimateReaderTextBytes, extractReaderImageUrls} from '@/features/reader/models/cacheMetrics';
import {
  buildReaderPreloadIndexSequence,
  buildRetainedReaderChapterIndexSet,
  sortReaderIndexesForEviction,
} from '@/features/reader/models/preloadScheduler';
import {messages} from '@/i18n';
import {libraryGateway} from '@/services/library/libraryGateway';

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
  const inflightChapterRequestsRef = useRef(new Map<string, Promise<CachedChapterEntry>>());
  const preloadGenerationRef = useRef(0);
  const warmedImagesRef = useRef(new Map<string, WarmedChapterEntry>());

  useEffect(() => {
    preloadGenerationRef.current += 1;
    chapterCacheRef.current.clear();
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
      inflightRequests: inflightChapterRequestsRef.current,
      maxTextBytes: toBudgetBytes(readerCacheSettings.textCacheLimitMb),
      orderedIndexes: textPreloadIndexes,
      retainedAheadCount: readerCacheSettings.preloadAheadChapterCount,
      retainedBehindCount: readerCacheSettings.preloadBehindChapterCount,
      staleGenerationRef: preloadGenerationRef,
    });
    void preloadChapterImages({
      bookId,
      cache: warmedImagesRef.current,
      chapterCache: chapterCacheRef.current,
      chapters: readerData.chapters,
      currentChapterId: readerData.selectedChapterId,
      currentChapterIndex,
      generation,
      inflightRequests: inflightChapterRequestsRef.current,
      maxImageBytes: toBudgetBytes(readerCacheSettings.imageCacheLimitMb),
      orderedIndexes: imagePreloadIndexes,
      retainedAheadCount: readerCacheSettings.imageWarmAheadChapterCount,
      retainedBehindCount: readerCacheSettings.imageKeepBehindChapterCount,
      staleGenerationRef: preloadGenerationRef,
    });
  }, [bookId, enabled, isReaderCacheSettingsReady, readerCacheSettings, readerData]);

  useEffect(() => () => {
    preloadGenerationRef.current += 1;
    releaseAllWarmedImages(warmedImagesRef.current);
    warmedImagesRef.current.clear();
    chapterCacheRef.current.clear();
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
  inflightRequests: Map<string, Promise<CachedChapterEntry>>;
  maxTextBytes: number | null;
  orderedIndexes: number[];
  retainedAheadCount: number;
  retainedBehindCount: number;
  staleGenerationRef: MutableRefObject<number>;
}) {
  for (const chapterIndex of input.orderedIndexes) {
    if (input.staleGenerationRef.current !== input.generation) {
      return;
    }

    const chapterId = input.chapters[chapterIndex]?.id;

    if (!chapterId) {
      continue;
    }

    if (input.cache.has(chapterId)) {
      if (isBudgetReached(sumChapterCacheBytes(input.cache), input.maxTextBytes)) {
        return;
      }

      continue;
    }

    if (isBudgetReached(sumChapterCacheBytes(input.cache), input.maxTextBytes)) {
      return;
    }

    const nextEntry = await getChapterEntry(input.bookId, chapterId, input.inflightRequests);

    if (input.staleGenerationRef.current !== input.generation) {
      return;
    }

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

    if (isBudgetReached(sumChapterCacheBytes(input.cache), input.maxTextBytes)) {
      return;
    }
  }
}

async function preloadChapterImages(input: {
  bookId: string;
  cache: Map<string, WarmedChapterEntry>;
  chapterCache: Map<string, CachedChapterEntry>;
  chapters: ReaderBookPayload['chapters'];
  currentChapterId: string;
  currentChapterIndex: number;
  generation: number;
  inflightRequests: Map<string, Promise<CachedChapterEntry>>;
  maxImageBytes: number | null;
  orderedIndexes: number[];
  retainedAheadCount: number;
  retainedBehindCount: number;
  staleGenerationRef: MutableRefObject<number>;
}) {
  for (const chapterIndex of input.orderedIndexes) {
    if (input.staleGenerationRef.current !== input.generation) {
      return;
    }

    const chapterId = input.chapters[chapterIndex]?.id;

    if (!chapterId || chapterId === input.currentChapterId || input.cache.has(chapterId)) {
      continue;
    }

    if (isBudgetReached(sumWarmedImageBytes(input.cache), input.maxImageBytes)) {
      return;
    }

    const nextEntry = input.chapterCache.get(chapterId) ?? await getChapterEntry(input.bookId, chapterId, input.inflightRequests);

    if (input.staleGenerationRef.current !== input.generation) {
      return;
    }

    const warmedChapterEntry = await warmChapterImages(nextEntry, input.maxImageBytes, input.cache, input.staleGenerationRef, input.generation);

    if (input.staleGenerationRef.current !== input.generation) {
      if (warmedChapterEntry) {
        releaseWarmedChapter(warmedChapterEntry);
      }

      return;
    }

    if (!warmedChapterEntry) {
      return;
    }

    input.cache.set(chapterId, warmedChapterEntry);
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
      return;
    }
  }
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
