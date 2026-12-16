import {useCallback, useEffect, useMemo, useRef, useState} from 'react';

import type {
  MangaReaderPage,
  ReaderCacheSettings,
} from '@/features/library/models/types';
import {
  buildMangaPageImageLoadIndexes,
  idleMangaReaderPageImageLoadState,
  loadMangaReaderPageImage,
  releaseFailedMangaReaderPageImages,
  releaseMangaReaderPageImageEntry,
  toMangaPageImageCacheBudgetBytes,
  trimMangaPageImageCache,
  type LoadedMangaReaderPageImage,
  type MangaPageImageCacheEntry,
  type MangaReaderPageImageLoadState,
} from '@/features/reader/models/mangaPageImageCache';
import {
  buildMangaAdjacentPageImageLoadRequests,
  buildMangaPageImageLoadRequests,
  dedupeMangaPageImageLoadRequests,
  type MangaReaderPageImageLoadRequest,
} from '@/features/reader/models/mangaPageImageLoadRequests';
import {
  shouldStartMangaPageImageLoad,
  syncSuppressedMangaPageImageUrls,
} from '@/features/reader/models/mangaPageImageLoadSuppression';
import {sortIndexesForEviction} from '@/features/reader/models/preloadScheduler';

export type {MangaReaderPageImageLoadState};

interface UseMangaReaderPageImageLoaderInput {
  activePageIndexes: number[];
  currentPageIndex: number;
  nextVolumePages?: MangaReaderPage[];
  pages: MangaReaderPage[];
  previousVolumePages?: MangaReaderPage[];
  readerCacheSettings: ReaderCacheSettings;
}

const mangaReaderPageImageConcurrencyLimit = 4;
const emptyMangaReaderPages: MangaReaderPage[] = [];

export function useMangaReaderPageImageLoader({
  activePageIndexes,
  currentPageIndex,
  nextVolumePages,
  pages,
  previousVolumePages,
  readerCacheSettings,
}: UseMangaReaderPageImageLoaderInput) {
  const resolvedNextVolumePages = nextVolumePages ?? emptyMangaReaderPages;
  const resolvedPreviousVolumePages = previousVolumePages ?? emptyMangaReaderPages;
  const [loadStates, setLoadStates] = useState<Record<string, MangaReaderPageImageLoadState>>({});
  const entriesRef = useRef<Map<string, MangaPageImageCacheEntry>>(new Map());
  const generationRef = useRef(0);
  const retryRecoveryImageUrlsRef = useRef<Set<string>>(new Set());
  const suppressedImageUrlsRef = useRef<Set<string>>(new Set());
  const pageImageUrlKey = useMemo(() => pages.map((page) => page.imageUrl).join('\n'), [pages]);
  const nextVolumePageImageUrlKey = useMemo(
    () => resolvedNextVolumePages.map((page) => page.imageUrl).join('\n'),
    [resolvedNextVolumePages],
  );
  const previousVolumePageImageUrlKey = useMemo(
    () => resolvedPreviousVolumePages.map((page) => page.imageUrl).join('\n'),
    [resolvedPreviousVolumePages],
  );
  const activePageIndexKey = activePageIndexes.join(',');
  const adjacentLoadRequests = useMemo(() => buildMangaAdjacentPageImageLoadRequests({
    currentPageCount: pages.length,
    currentPageIndex,
    nextVolumePages: resolvedNextVolumePages,
    previousVolumePages: resolvedPreviousVolumePages,
    readerCacheSettings,
  }), [
    currentPageIndex,
    nextVolumePageImageUrlKey,
    pageImageUrlKey,
    previousVolumePageImageUrlKey,
    readerCacheSettings.mangaKeepBehindPageCount,
    readerCacheSettings.mangaPreloadAheadPageCount,
  ]);
  const adjacentLoadRequestKey = adjacentLoadRequests.map((request) => request.imageUrl).join('\n');
  const loadRequests = useMemo(() => dedupeMangaPageImageLoadRequests([
    ...buildMangaPageImageLoadRequests(
      pages,
      buildMangaPageImageLoadIndexes({
        activePageIndexes,
        aheadLimit: readerCacheSettings.mangaPreloadAheadPageCount,
        behindLimit: readerCacheSettings.mangaKeepBehindPageCount,
        currentPageIndex,
        pageCount: pages.length,
      }),
    ),
    ...adjacentLoadRequests,
  ]), [
    activePageIndexKey,
    adjacentLoadRequestKey,
    currentPageIndex,
    pages,
    readerCacheSettings.mangaKeepBehindPageCount,
    readerCacheSettings.mangaPreloadAheadPageCount,
  ]);
  const retainedAdjacentImageUrls = useMemo(
    () => new Set(adjacentLoadRequests.map((request) => request.imageUrl)),
    [adjacentLoadRequestKey],
  );
  const activeImageUrls = useMemo(() => new Set(buildMangaPageImageLoadRequests(
    pages,
    buildMangaPageImageLoadIndexes({
      activePageIndexes,
      aheadLimit: 0,
      behindLimit: 0,
      currentPageIndex,
      pageCount: pages.length,
    }),
  ).map((request) => request.imageUrl)), [activePageIndexKey, currentPageIndex, pages]);
  const loadRequestKey = loadRequests.map((request) => request.imageUrl).join('\n');
  const loadRequestImageUrls = useMemo(
    () => new Set(loadRequests.map((request) => request.imageUrl)),
    [loadRequestKey],
  );
  const activeImageUrlKey = [...activeImageUrls].join('\n');
  const latestInputRef = useRef({
    activePageIndexes,
    activeImageUrls,
    currentPageIndex,
    loadRequestImageUrls,
    loadRequests,
    pages,
    readerCacheSettings,
    retainedAdjacentImageUrls,
  });

  latestInputRef.current = {
    activePageIndexes,
    activeImageUrls,
    currentPageIndex,
    loadRequestImageUrls,
    loadRequests,
    pages,
    readerCacheSettings,
    retainedAdjacentImageUrls,
  };

  const removeLoadStates = useCallback((imageUrls: string[]) => {
    if (imageUrls.length === 0) {
      return;
    }

    setLoadStates((current) => {
      const nextLoadStates = {...current};

      for (const imageUrl of imageUrls) {
        delete nextLoadStates[imageUrl];
      }

      return nextLoadStates;
    });
  }, []);

  const trimCurrentCache = useCallback(() => {
    const currentInput = latestInputRef.current;

    const removedImageUrls = trimMangaPageImageCache({
      activePageIndexes: currentInput.activePageIndexes,
      aheadLimit: currentInput.readerCacheSettings.mangaPreloadAheadPageCount,
      behindLimit: currentInput.readerCacheSettings.mangaKeepBehindPageCount,
      cache: entriesRef.current,
      currentPageIndex: currentInput.currentPageIndex,
      maxImageBytes: toMangaPageImageCacheBudgetBytes(currentInput.readerCacheSettings.imageCacheLimitMb),
      pages: currentInput.pages,
      releaseEntry: releaseMangaReaderPageImageEntry,
      retainedImageUrls: currentInput.retainedAdjacentImageUrls,
    });

    syncSuppressedMangaPageImageUrls({
      activeImageUrls: currentInput.activeImageUrls,
      loadRequestImageUrls: currentInput.loadRequestImageUrls,
      removedImageUrls,
      suppressedImageUrls: suppressedImageUrlsRef.current,
    });

    return removedImageUrls;
  }, []);

  const startImageLoad = useCallback((request: MangaReaderPageImageLoadRequest) => {
    const currentInput = latestInputRef.current;
    const isActiveImage = currentInput.activeImageUrls.has(request.imageUrl);

    if (!shouldStartMangaPageImageLoad({
      activeImageUrls: currentInput.activeImageUrls,
      imageUrl: request.imageUrl,
      suppressedImageUrls: suppressedImageUrlsRef.current,
    })) {
      return false;
    }

    const existingEntry = entriesRef.current.get(request.imageUrl);

    if (existingEntry?.status === 'loading' || existingEntry?.status === 'loaded' || existingEntry?.status === 'error') {
      return true;
    }

    if (getLoadingImageCount(entriesRef.current) >= mangaReaderPageImageConcurrencyLimit && isActiveImage) {
      const removedImageUrl = releaseFarthestNonActiveLoadingImage(
        entriesRef.current,
        currentInput.activeImageUrls,
        currentInput.currentPageIndex,
      );

      if (removedImageUrl) {
        removeLoadStates([removedImageUrl]);
      }
    }

    if (getLoadingImageCount(entriesRef.current) >= mangaReaderPageImageConcurrencyLimit) {
      return false;
    }

    const abortController = new AbortController();
    const generation = generationRef.current;

    entriesRef.current.set(request.imageUrl, {
      abortController,
      estimatedBytes: 0,
      imageUrl: request.imageUrl,
      loadedBytes: 0,
      objectUrl: null,
      pageIndex: request.pageIndex,
      speedBytesPerSecond: null,
      status: 'loading',
      totalBytes: null,
    });
    setLoadStates((current) => ({
      ...current,
      [request.imageUrl]: {
        loadedBytes: 0,
        objectUrl: null,
        speedBytesPerSecond: null,
        status: 'loading',
        totalBytes: null,
      },
    }));

    void loadMangaReaderPageImage(request.imageUrl, abortController.signal, (progress) => {
      const entry = entriesRef.current.get(request.imageUrl);

      if (!entry || generationRef.current !== generation || entry.abortController !== abortController) {
        return;
      }

      setLoadStates((current) => ({
        ...current,
        [request.imageUrl]: {
          ...progress,
          objectUrl: null,
          status: 'loading',
        },
      }));
    }, request.parts)
      .then((loadedImage) => {
        const entry = entriesRef.current.get(request.imageUrl);

        if (!entry || generationRef.current !== generation || entry.abortController !== abortController) {
          URL.revokeObjectURL(loadedImage.objectUrl);
          return;
        }

        entriesRef.current.set(request.imageUrl, toLoadedEntry(request, loadedImage));

        const shouldRecoverFailedPages = retryRecoveryImageUrlsRef.current.delete(request.imageUrl);
        const recoveredImageUrls = shouldRecoverFailedPages
          ? releaseFailedMangaReaderPageImages(
            entriesRef.current,
            releaseMangaReaderPageImageEntry,
          )
          : [];

        for (const recoveredImageUrl of recoveredImageUrls) {
          suppressedImageUrlsRef.current.delete(recoveredImageUrl);
        }

        const removedImageUrls = trimCurrentCache();

        setLoadStates((current) => {
          const nextLoadStates = {
            ...current,
            [request.imageUrl]: {
              loadedBytes: loadedImage.loadedBytes,
              objectUrl: loadedImage.objectUrl,
              speedBytesPerSecond: loadedImage.speedBytesPerSecond,
              status: 'loaded' as const,
              totalBytes: loadedImage.totalBytes,
            },
          };

          for (const removedImageUrl of [...recoveredImageUrls, ...removedImageUrls]) {
            delete nextLoadStates[removedImageUrl];
          }

          return nextLoadStates;
        });
      })
      .catch((loadError) => {
        if (isAbortError(loadError)) {
          return;
        }

        const entry = entriesRef.current.get(request.imageUrl);

        if (!entry || generationRef.current !== generation || entry.abortController !== abortController) {
          return;
        }

        entriesRef.current.set(request.imageUrl, {
          ...entry,
          abortController: null,
          objectUrl: null,
          status: 'error',
        });
        setLoadStates((current) => ({
          ...current,
          [request.imageUrl]: {
            loadedBytes: current[request.imageUrl]?.loadedBytes ?? 0,
            objectUrl: null,
            speedBytesPerSecond: current[request.imageUrl]?.speedBytesPerSecond ?? null,
            status: 'error',
            totalBytes: current[request.imageUrl]?.totalBytes ?? null,
          },
        }));
      });

    return true;
  }, [removeLoadStates, trimCurrentCache]);

  const drainLoadQueue = useCallback(() => {
    for (const request of latestInputRef.current.loadRequests) {
      if (!startImageLoad(request)) {
        return;
      }
    }
  }, [startImageLoad]);

  useEffect(() => {
    suppressedImageUrlsRef.current.clear();
  }, [
    adjacentLoadRequestKey,
    currentPageIndex,
    pageImageUrlKey,
    readerCacheSettings.imageCacheLimitMb,
    readerCacheSettings.mangaKeepBehindPageCount,
    readerCacheSettings.mangaPreloadAheadPageCount,
  ]);

  useEffect(() => {
    const removedImageUrls = trimCurrentCache();

    removeLoadStates(removedImageUrls);
    drainLoadQueue();
  }, [
    activeImageUrlKey,
    currentPageIndex,
    drainLoadQueue,
    loadStates,
    loadRequestKey,
    pageImageUrlKey,
    readerCacheSettings.imageCacheLimitMb,
    readerCacheSettings.mangaKeepBehindPageCount,
    readerCacheSettings.mangaPreloadAheadPageCount,
    removeLoadStates,
    trimCurrentCache,
  ]);

  useEffect(() => () => {
    generationRef.current += 1;

    for (const entry of entriesRef.current.values()) {
      releaseMangaReaderPageImageEntry(entry);
    }

    entriesRef.current.clear();
  }, []);

  function getPageImageLoadState(page: MangaReaderPage | undefined): MangaReaderPageImageLoadState {
    if (!page) {
      return idleMangaReaderPageImageLoadState;
    }

    return loadStates[page.imageUrl] ?? idleMangaReaderPageImageLoadState;
  }

  function retryPageImage(page: MangaReaderPage) {
    const entry = entriesRef.current.get(page.imageUrl);

    if (entry?.status !== 'error') {
      return;
    }

    releaseMangaReaderPageImageEntry(entry);
    entriesRef.current.delete(page.imageUrl);
    suppressedImageUrlsRef.current.delete(page.imageUrl);
    retryRecoveryImageUrlsRef.current.add(page.imageUrl);
    removeLoadStates([page.imageUrl]);
    startImageLoad({
      imageUrl: page.imageUrl,
      pageIndex: page.index,
      ...(page.parts?.length ? {parts: page.parts} : {}),
    });
  }

  return {
    getPageImageLoadState,
    retryPageImage,
  };
}

function toLoadedEntry(
  request: MangaReaderPageImageLoadRequest,
  loadedImage: LoadedMangaReaderPageImage,
): MangaPageImageCacheEntry {
  return {
    abortController: null,
    estimatedBytes: loadedImage.estimatedBytes,
    imageUrl: request.imageUrl,
    loadedBytes: loadedImage.loadedBytes,
    objectUrl: loadedImage.objectUrl,
    pageIndex: request.pageIndex,
    speedBytesPerSecond: loadedImage.speedBytesPerSecond,
    status: 'loaded',
    totalBytes: loadedImage.totalBytes,
  };
}

function getLoadingImageCount(entries: Map<string, MangaPageImageCacheEntry>) {
  let loadingImageCount = 0;

  for (const entry of entries.values()) {
    if (entry.status === 'loading') {
      loadingImageCount += 1;
    }
  }

  return loadingImageCount;
}

function releaseFarthestNonActiveLoadingImage(
  entries: Map<string, MangaPageImageCacheEntry>,
  activeImageUrls: Set<string>,
  currentPageIndex: number,
) {
  const candidateIndexes = Array.from(entries.values())
    .filter((entry) => entry.status === 'loading')
    .filter((entry) => !activeImageUrls.has(entry.imageUrl))
    .map((entry) => entry.pageIndex);
  const [selectedIndex] = sortIndexesForEviction(candidateIndexes, currentPageIndex);

  if (selectedIndex === undefined) {
    return null;
  }

  const selectedEntry = Array.from(entries.values()).find((entry) => entry.pageIndex === selectedIndex);

  if (!selectedEntry) {
    return null;
  }

  releaseMangaReaderPageImageEntry(selectedEntry);
  entries.delete(selectedEntry.imageUrl);

  return selectedEntry.imageUrl;
}

function isAbortError(error: unknown) {
  return error instanceof Error && error.name === 'AbortError';
}
