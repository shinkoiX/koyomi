import {useCallback, useEffect, useState} from 'react';

import type {MangaReaderPayload} from '@/features/library/models/types';
import {messages} from '@/i18n';
import {libraryGateway} from '@/services/library/libraryGateway';

interface UseMangaReaderViewModelOptions {
  bookId: string;
  enabled: boolean;
  initialVolumeId?: string | null;
}

interface MangaReaderViewModel {
  goToVolume: (volumeId: string) => void;
  isReaderLoading: boolean;
  readerData: MangaReaderPayload | null;
  readerError: string | null;
  retryReader: () => void;
}

interface MangaReaderRequest {
  bookId: string;
  initialVolumeId: string | null;
  retryKey: number;
  volumeId: string | null;
}

export function useMangaReaderViewModel({
  bookId,
  enabled,
  initialVolumeId,
}: UseMangaReaderViewModelOptions): MangaReaderViewModel {
  const requestedInitialVolumeId = initialVolumeId ?? null;
  const [readerRequest, setReaderRequest] = useState<MangaReaderRequest>(() => createMangaReaderRequest(
    bookId,
    requestedInitialVolumeId,
  ));
  const [isReaderLoading, setIsReaderLoading] = useState(enabled);
  const [readerData, setReaderData] = useState<MangaReaderPayload | null>(null);
  const [readerError, setReaderError] = useState<string | null>(null);

  useEffect(() => {
    setReaderRequest((current) => {
      const nextRequest = createMangaReaderRequest(bookId, requestedInitialVolumeId);

      return isSameMangaReaderRequest(current, nextRequest) ? current : nextRequest;
    });
    setIsReaderLoading(enabled);
    setReaderData(null);
    setReaderError(null);
  }, [bookId, enabled, requestedInitialVolumeId]);

  useEffect(() => {
    if (
      !enabled ||
      readerRequest.bookId !== bookId ||
      readerRequest.initialVolumeId !== requestedInitialVolumeId
    ) {
      return;
    }

    let isCancelled = false;

    async function loadMangaReader() {
      setIsReaderLoading(true);
      setReaderError(null);

      try {
        const payload = await libraryGateway.getMangaReaderBook(bookId, {
          volumeId: readerRequest.volumeId ?? undefined,
        });

        if (isCancelled) {
          return;
        }

        setReaderData(payload);
      } catch (loadError) {
        if (!isCancelled) {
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
  }, [bookId, enabled, readerRequest, requestedInitialVolumeId]);

  const goToVolume = useCallback((volumeId: string) => {
    setReaderRequest((current) => ({
      ...current,
      volumeId,
    }));
    setReaderError(null);
  }, []);

  function retryReader() {
    setReaderRequest((current) => ({
      ...current,
      retryKey: current.retryKey + 1,
    }));
  }

  return {
    goToVolume,
    isReaderLoading,
    readerData,
    readerError,
    retryReader,
  };
}

function createMangaReaderRequest(bookId: string, initialVolumeId: string | null): MangaReaderRequest {
  return {
    bookId,
    initialVolumeId,
    retryKey: 0,
    volumeId: initialVolumeId,
  };
}

function isSameMangaReaderRequest(left: MangaReaderRequest, right: MangaReaderRequest) {
  return (
    left.bookId === right.bookId &&
    left.initialVolumeId === right.initialVolumeId &&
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
