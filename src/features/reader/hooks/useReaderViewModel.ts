import {useCallback, useEffect, useRef, useState} from 'react';

import type {ReaderBookPayload, ReaderCacheSettings} from '@/features/library/models/types';
import {readerCacheSettingsDefaults} from '@/features/reader/config/cacheSettings';
import {
  createAbortableReaderRequestCache,
  isReaderRequestAbortError,
} from '@/features/reader/models/abortableReaderRequestCache';
import {
  createCachedChapterEntry,
  getChapterEntry,
  preloadChapterTextCache,
  toBudgetBytes,
  trimChapterCache,
  type CachedChapterEntry,
} from '@/features/reader/models/readerChapterCache';
import {
  preloadChapterImages,
  releaseAllWarmedImages,
  trimWarmedImageCache,
  type WarmedChapterEntry,
} from '@/features/reader/models/readerImageWarmCache';
import {buildPreloadIndexSequence} from '@/features/reader/models/preloadScheduler';
import {messages} from '@/i18n';
import {libraryGateway} from '@/services/library/libraryGateway';
import type {ReaderDocumentGateway} from '@/services/library/readerGateway';

interface UseReaderViewModelOptions {
  bookId: string;
  enabled: boolean;
  gateway?: ReaderDocumentGateway;
  initialChapterId?: string | null;
  useRoutePayloadCache?: boolean;
}

interface ReaderViewModel {
  chapterCacheVersion: number;
  getCachedChapterEntry: (chapterId: string) => CachedChapterEntry | null;
  goToChapter: (chapterId: string) => void;
  isReaderCacheSettingsReady: boolean;
  canPreload: boolean;
  isReaderLoading: boolean;
  readerData: ReaderBookPayload | null;
  readerError: string | null;
  retryReader: () => void;
}

export function useReaderViewModel({
  bookId,
  enabled,
  gateway = libraryGateway,
  initialChapterId,
  useRoutePayloadCache = true,
}: UseReaderViewModelOptions): ReaderViewModel {
  const [activeChapterId, setActiveChapterId] = useState<string | null>(initialChapterId ?? null);
  const [chapterCacheVersion, setChapterCacheVersion] = useState(0);
  const [isReaderCacheSettingsReady, setIsReaderCacheSettingsReady] = useState(false);
  const [isReaderLoading, setIsReaderLoading] = useState(true);
  const [readerCacheSettings, setReaderCacheSettings] = useState<ReaderCacheSettings>(readerCacheSettingsDefaults);
  const [readerData, setReaderData] = useState<ReaderBookPayload | null>(null);
  const [readerError, setReaderError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);
  const chapterCacheRef = useRef(new Map<string, CachedChapterEntry>());
  const chapterRequestsRef = useRef(createAbortableReaderRequestCache<CachedChapterEntry>());
  const preloadGenerationRef = useRef(0);
  const warmedImagesRef = useRef(new Map<string, WarmedChapterEntry>());

  useEffect(() => {
    preloadGenerationRef.current += 1;
    chapterCacheRef.current.clear();
    chapterRequestsRef.current.abortAll();
    releaseAllWarmedImages(warmedImagesRef.current);
    warmedImagesRef.current.clear();
    setActiveChapterId(initialChapterId ?? null);
    setIsReaderCacheSettingsReady(!enabled);
    setIsReaderLoading(enabled);
    setReaderCacheSettings(readerCacheSettingsDefaults);
    setReaderData(null);
    setReaderError(null);
    setRetryKey(0);
    setChapterCacheVersion((current) => current + 1);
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
      const requestKey = requestedChapterId ?? '__default__';
      const cachedEntry = requestedChapterId ? chapterCacheRef.current.get(requestedChapterId) ?? null : null;

      chapterRequestsRef.current.abortExcept(new Set([requestKey]));

      if (cachedEntry) {
        setReaderData(cachedEntry.payload);
        setReaderError(null);
        setIsReaderLoading(false);
        return;
      }

      setIsReaderLoading(true);
      setReaderError(null);

      try {
        const nextEntry = await getChapterEntry(
          bookId,
          requestedChapterId,
          chapterRequestsRef.current,
          gateway,
          useRoutePayloadCache,
        );

        if (isCancelled) {
          return;
        }

        chapterCacheRef.current.set(nextEntry.chapterId, nextEntry);
        setChapterCacheVersion((current) => current + 1);
        setReaderData(nextEntry.payload);

        if (requestedChapterId && requestedChapterId !== nextEntry.chapterId) {
          setActiveChapterId(nextEntry.chapterId);
        }
      } catch (loadError) {
        if (isCancelled || isReaderRequestAbortError(loadError)) {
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
  }, [activeChapterId, bookId, enabled, gateway, retryKey, useRoutePayloadCache]);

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
    const inflightBatchChapterIds = new Set<string>();
    const preloadAbortController = new AbortController();
    const textPreloadIndexes = buildPreloadIndexSequence(
      readerData.chapters.length,
      currentChapterIndex,
      readerCacheSettings.preloadAheadChapterCount,
      readerCacheSettings.preloadBehindChapterCount,
    );
    const imagePreloadIndexes = buildPreloadIndexSequence(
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
      gateway,
      inflightBatchChapterIds,
      maxTextBytes: toBudgetBytes(readerCacheSettings.textCacheLimitMb),
      onCacheChange: () => setChapterCacheVersion((current) => current + 1),
      orderedIndexes: textPreloadIndexes,
      retainedAheadCount: readerCacheSettings.preloadAheadChapterCount,
      retainedBehindCount: readerCacheSettings.preloadBehindChapterCount,
      signal: preloadAbortController.signal,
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
        signal: preloadAbortController.signal,
        staleGenerationRef: preloadGenerationRef,
      });
    }).catch(() => undefined);

    return () => {
      preloadAbortController.abort();
    };
  }, [bookId, enabled, gateway, isReaderCacheSettingsReady, readerCacheSettings, readerData]);

  useEffect(() => () => {
    preloadGenerationRef.current += 1;
    releaseAllWarmedImages(warmedImagesRef.current);
    warmedImagesRef.current.clear();
    chapterCacheRef.current.clear();
    chapterRequestsRef.current.abortAll();
  }, []);

  const goToChapter = useCallback((chapterId: string) => {
    setActiveChapterId(chapterId);
    setReaderError(null);
  }, []);

  const getCachedChapterEntry = useCallback((chapterId: string) => (
    chapterCacheRef.current.get(chapterId) ?? null
  ), []);

  function retryReader() {
    preloadGenerationRef.current += 1;
    chapterRequestsRef.current.abortAll();

    if (readerData) {
      chapterCacheRef.current.delete(readerData.selectedChapterId);
    } else if (activeChapterId) {
      chapterCacheRef.current.delete(activeChapterId);
    }

    setRetryKey((current) => current + 1);
  }

  return {
    chapterCacheVersion,
    canPreload: isReaderCacheSettingsReady && readerCacheSettings.preloadAheadChapterCount !== 0 && readerCacheSettings.textCacheLimitMb !== 0,
    getCachedChapterEntry,
    goToChapter,
    isReaderCacheSettingsReady,
    isReaderLoading,
    readerData,
    readerError,
    retryReader,
  };
}

function getErrorMessage(error: unknown) {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  return messages.common.requestFailed;
}
