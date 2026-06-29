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

export function useMangaReaderViewModel({
  bookId,
  enabled,
  initialVolumeId,
}: UseMangaReaderViewModelOptions): MangaReaderViewModel {
  const [activeVolumeId, setActiveVolumeId] = useState<string | null>(null);
  const [isReaderLoading, setIsReaderLoading] = useState(true);
  const [readerData, setReaderData] = useState<MangaReaderPayload | null>(null);
  const [readerError, setReaderError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    setActiveVolumeId(initialVolumeId ?? null);
    setIsReaderLoading(enabled);
    setReaderData(null);
    setReaderError(null);
    setRetryKey(0);
  }, [bookId, enabled, initialVolumeId]);

  useEffect(() => {
    if (!enabled) {
      return;
    }

    let isCancelled = false;

    async function loadMangaReader() {
      setIsReaderLoading(true);
      setReaderError(null);

      try {
        const payload = await libraryGateway.getMangaReaderBook(bookId, {
          volumeId: activeVolumeId ?? undefined,
        });

        if (isCancelled) {
          return;
        }

        setReaderData(payload);

        if (activeVolumeId && activeVolumeId !== payload.selectedVolumeId) {
          setActiveVolumeId(payload.selectedVolumeId);
        }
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
  }, [activeVolumeId, bookId, enabled, retryKey]);

  const goToVolume = useCallback((volumeId: string) => {
    setActiveVolumeId(volumeId);
    setReaderError(null);
  }, []);

  function retryReader() {
    setRetryKey((current) => current + 1);
  }

  return {
    goToVolume,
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
