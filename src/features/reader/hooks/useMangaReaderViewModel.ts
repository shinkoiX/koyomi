import {useCallback, useEffect, useRef, useState} from 'react';

import type {
  MangaReaderPageTurnDirection,
  MangaReaderPayload,
  MangaReaderResolvedPageLayout,
  ReaderCacheSettings,
} from '@/features/library/models/types';
import {readerCacheSettingsDefaults} from '@/features/reader/config/cacheSettings';
import {
  createAbortableReaderRequestCache,
  isReaderRequestAbortError,
} from '@/features/reader/models/abortableReaderRequestCache';
import {createMangaReaderPayloadCache} from '@/features/reader/models/mangaReaderPayloadCache';
import {loadMangaReaderRoutePayload} from '@/features/reader/models/readerRoutePayloadCache';
import {messages} from '@/i18n';
import {libraryGateway} from '@/services/library/libraryGateway';

interface UseMangaReaderViewModelOptions {
  bookId: string;
  doublePageIncludesCover: boolean;
  enabled: boolean;
  initialVolumeId?: string | null;
  pageLayout: MangaReaderResolvedPageLayout;
  pageTurnDirection: MangaReaderPageTurnDirection;
}

interface MangaReaderViewModel {
  goToVolume: (volumeId: string) => void;
  isReaderDataCurrent: boolean;
  isReaderCacheSettingsReady: boolean;
  isReaderLoading: boolean;
  preloadedVolumePayloads: Record<string, MangaReaderPayload>;
  readerCacheSettings: ReaderCacheSettings;
  readerData: MangaReaderPayload | null;
  readerError: string | null;
  retryReader: () => void;
}

interface MangaReaderRequest {
  bookId: string;
  doublePageIncludesCover: boolean;
  initialVolumeId: string | null;
  pageLayout: MangaReaderResolvedPageLayout;
  pageTurnDirection: MangaReaderPageTurnDirection;
  retryKey: number;
  volumeId: string | null;
}

interface MangaReaderLoadedRequest {
  bookId: string;
  doublePageIncludesCover: boolean;
  initialVolumeId: string | null;
  pageLayout: MangaReaderResolvedPageLayout;
  pageTurnDirection: MangaReaderPageTurnDirection;
  selectedVolumeId: string;
}

export function useMangaReaderViewModel({
  bookId,
  doublePageIncludesCover,
  enabled,
  initialVolumeId,
  pageLayout,
  pageTurnDirection,
}: UseMangaReaderViewModelOptions): MangaReaderViewModel {
  const requestedInitialVolumeId = initialVolumeId ?? null;
  const [readerRequest, setReaderRequest] = useState<MangaReaderRequest>(() => createMangaReaderRequest(
    bookId,
    requestedInitialVolumeId,
    pageLayout,
    pageTurnDirection,
    doublePageIncludesCover,
  ));
  const [isReaderCacheSettingsReady, setIsReaderCacheSettingsReady] = useState(!enabled);
  const [isReaderLoading, setIsReaderLoading] = useState(enabled);
  const [readerCacheSettings, setReaderCacheSettings] = useState<ReaderCacheSettings>(readerCacheSettingsDefaults);
  const [readerData, setReaderData] = useState<MangaReaderPayload | null>(null);
  const [readerDataRequest, setReaderDataRequest] = useState<MangaReaderLoadedRequest | null>(null);
  const [readerError, setReaderError] = useState<string | null>(null);
  const [preloadedVolumePayloads, setPreloadedVolumePayloads] = useState<Record<string, MangaReaderPayload>>({});
  const payloadCacheGenerationRef = useRef(0);
  const payloadCacheRef = useRef(createMangaReaderPayloadCache());
  const payloadRequestsRef = useRef(createAbortableReaderRequestCache<MangaReaderPayload>());
  const isReaderDataCurrent = isCurrentMangaReaderData({
    bookId,
    initialVolumeId: requestedInitialVolumeId,
    pageLayout,
    pageTurnDirection,
    doublePageIncludesCover,
    readerData,
    readerDataRequest,
    readerRequest,
  });

  useEffect(() => {
    payloadCacheGenerationRef.current += 1;
    payloadRequestsRef.current.abortAll();
    payloadCacheRef.current.clear();
    setPreloadedVolumePayloads({});
    setReaderRequest((current) => {
      const nextRequest = createNextMangaReaderRequest(
        current,
        bookId,
        requestedInitialVolumeId,
        pageLayout,
        pageTurnDirection,
        doublePageIncludesCover,
      );

      return isSameMangaReaderRequest(current, nextRequest) ? current : nextRequest;
    });
    setIsReaderLoading(enabled);
    setReaderData(null);
    setReaderDataRequest(null);
    setReaderError(null);
  }, [bookId, doublePageIncludesCover, enabled, pageLayout, pageTurnDirection, requestedInitialVolumeId]);

  useEffect(() => {
    setIsReaderCacheSettingsReady(!enabled);
    setReaderCacheSettings(readerCacheSettingsDefaults);
  }, [enabled]);

  useEffect(() => {
    if (!enabled) {
      return;
    }

    let isCancelled = false;

    async function loadReaderCacheSettings() {
      try {
        const nextSettings = await libraryGateway.getReaderCacheSettings();

        if (!isCancelled) {
          setReaderCacheSettings(nextSettings);
        }
      } catch {
        if (!isCancelled) {
          setReaderCacheSettings(readerCacheSettingsDefaults);
        }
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
    if (
      !enabled ||
      readerRequest.bookId !== bookId ||
      readerRequest.initialVolumeId !== requestedInitialVolumeId ||
      readerRequest.pageLayout !== pageLayout ||
      readerRequest.pageTurnDirection !== pageTurnDirection ||
      readerRequest.doublePageIncludesCover !== doublePageIncludesCover
    ) {
      return;
    }

    let isCancelled = false;

    async function loadMangaReader() {
      setIsReaderLoading(true);
      setReaderError(null);
      const generation = payloadCacheGenerationRef.current;
      const requestKey = getMangaReaderRequestKey(readerRequest.volumeId);

      payloadRequestsRef.current.abortExcept(new Set([requestKey]));

      try {
        const payload = await getMangaReaderPayload(readerRequest.volumeId, generation);

        if (isCancelled || payloadCacheGenerationRef.current !== generation) {
          return;
        }

        setReaderData(payload);
        setReaderDataRequest({
          bookId,
          initialVolumeId: readerRequest.initialVolumeId,
          pageLayout: readerRequest.pageLayout,
          pageTurnDirection: readerRequest.pageTurnDirection,
          doublePageIncludesCover: readerRequest.doublePageIncludesCover,
          selectedVolumeId: payload.selectedVolumeId,
        });
      } catch (loadError) {
        if (!isCancelled && !isReaderRequestAbortError(loadError)) {
          setReaderError(getErrorMessage(loadError));
        }
      } finally {
        if (!isCancelled) {
          setIsReaderLoading(false);
        }
      }
    }

    void loadMangaReader();

    return () => {
      isCancelled = true;
    };
  }, [bookId, doublePageIncludesCover, enabled, pageLayout, pageTurnDirection, readerRequest, requestedInitialVolumeId]);

  useEffect(() => {
    if (!enabled || !readerData || !isReaderDataCurrent) {
      return;
    }

    const currentVolumeIndex = readerData.volumes.findIndex((volume) => volume.id === readerData.selectedVolumeId);

    if (currentVolumeIndex < 0) {
      return;
    }

    const generation = payloadCacheGenerationRef.current;
    const adjacentVolumeIds = [
      readerData.volumes[currentVolumeIndex + 1]?.id,
      readerData.volumes[currentVolumeIndex - 1]?.id,
    ].filter((volumeId): volumeId is string => Boolean(volumeId));
    const retainedVolumeIds = new Set([
      readerData.selectedVolumeId,
      ...adjacentVolumeIds,
    ]);

    payloadCacheRef.current.retain(retainedVolumeIds);
    setPreloadedVolumePayloads(payloadCacheRef.current.toRecord());
    payloadRequestsRef.current.abortExcept(retainedVolumeIds);

    for (const volumeId of adjacentVolumeIds) {
      void getMangaReaderPayload(volumeId, generation).catch(() => undefined);
    }
  }, [enabled, isReaderDataCurrent, readerData]);

  const goToVolume = useCallback((volumeId: string) => {
    setReaderRequest((current) => ({
      ...current,
      volumeId,
    }));
    setReaderError(null);
  }, []);

  function getMangaReaderPayload(volumeId: string | null, generation: number) {
    if (volumeId) {
      const cachedPayload = payloadCacheRef.current.get(volumeId);

      if (cachedPayload) {
        return Promise.resolve(cachedPayload);
      }
    }

    const requestKey = getMangaReaderRequestKey(volumeId);

    return payloadRequestsRef.current.getOrCreate(requestKey, (signal) => (
      loadMangaReaderRoutePayload({
        bookId,
        doublePageIncludesCover,
        pageLayout,
        pageTurnDirection,
        volumeId,
      }, () => libraryGateway.getMangaReaderBook(bookId, {
        doublePageIncludesCover,
        pageLayout,
        pageTurnDirection,
        signal,
        volumeId: volumeId ?? undefined,
      })).then((payload) => {
        if (payloadCacheGenerationRef.current === generation) {
          cacheMangaReaderPayload(payload);
        }

        return payload;
      })
    ));
  }

  function cacheMangaReaderPayload(payload: MangaReaderPayload) {
    payloadCacheRef.current.set(payload);
    setPreloadedVolumePayloads(payloadCacheRef.current.toRecord());
  }

  function retryReader() {
    payloadCacheGenerationRef.current += 1;

    const currentVolumeId = readerData?.selectedVolumeId ?? readerRequest.volumeId;
    payloadRequestsRef.current.abort(getMangaReaderRequestKey(currentVolumeId));

    if (currentVolumeId) {
      payloadCacheRef.current.delete(currentVolumeId);
      setPreloadedVolumePayloads(payloadCacheRef.current.toRecord());
    }

    setReaderRequest((current) => ({
      ...current,
      retryKey: current.retryKey + 1,
    }));
  }

  useEffect(() => () => {
    payloadRequestsRef.current.abortAll();
  }, []);

  return {
    goToVolume,
    isReaderDataCurrent,
    isReaderCacheSettingsReady,
    isReaderLoading,
    preloadedVolumePayloads,
    readerCacheSettings,
    readerData,
    readerError,
    retryReader,
  };
}

function getMangaReaderRequestKey(volumeId: string | null) {
  return volumeId ?? '__default__';
}

function isCurrentMangaReaderData(input: {
  bookId: string;
  initialVolumeId: string | null;
  pageLayout: MangaReaderResolvedPageLayout;
  pageTurnDirection: MangaReaderPageTurnDirection;
  doublePageIncludesCover: boolean;
  readerData: MangaReaderPayload | null;
  readerDataRequest: MangaReaderLoadedRequest | null;
  readerRequest: MangaReaderRequest;
}) {
  if (!input.readerData || !input.readerDataRequest) {
    return false;
  }

  return input.readerDataRequest.bookId === input.bookId &&
    input.readerDataRequest.initialVolumeId === input.initialVolumeId &&
    input.readerDataRequest.pageLayout === input.pageLayout &&
    input.readerDataRequest.pageTurnDirection === input.pageTurnDirection &&
    input.readerDataRequest.doublePageIncludesCover === input.doublePageIncludesCover &&
    (
      input.readerRequest.volumeId === null ||
      input.readerDataRequest.selectedVolumeId === input.readerRequest.volumeId
    );
}

function createMangaReaderRequest(
  bookId: string,
  initialVolumeId: string | null,
  pageLayout: MangaReaderResolvedPageLayout,
  pageTurnDirection: MangaReaderPageTurnDirection,
  doublePageIncludesCover: boolean,
): MangaReaderRequest {
  return {
    bookId,
    doublePageIncludesCover,
    initialVolumeId,
    pageLayout,
    pageTurnDirection,
    retryKey: 0,
    volumeId: initialVolumeId,
  };
}

function createNextMangaReaderRequest(
  current: MangaReaderRequest,
  bookId: string,
  initialVolumeId: string | null,
  pageLayout: MangaReaderResolvedPageLayout,
  pageTurnDirection: MangaReaderPageTurnDirection,
  doublePageIncludesCover: boolean,
): MangaReaderRequest {
  const isSameReaderTarget = current.bookId === bookId && current.initialVolumeId === initialVolumeId;

  return {
    bookId,
    doublePageIncludesCover,
    initialVolumeId,
    pageLayout,
    pageTurnDirection,
    retryKey: isSameReaderTarget ? current.retryKey : 0,
    volumeId: isSameReaderTarget ? current.volumeId : initialVolumeId,
  };
}

function isSameMangaReaderRequest(left: MangaReaderRequest, right: MangaReaderRequest) {
  return (
    left.bookId === right.bookId &&
    left.doublePageIncludesCover === right.doublePageIncludesCover &&
    left.initialVolumeId === right.initialVolumeId &&
    left.pageLayout === right.pageLayout &&
    left.pageTurnDirection === right.pageTurnDirection &&
    left.retryKey === right.retryKey &&
    left.volumeId === right.volumeId
  );
}

function getErrorMessage(error: unknown) {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  return messages.common.requestFailed;
}
