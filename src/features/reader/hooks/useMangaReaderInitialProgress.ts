import {useEffect, useState} from 'react';

import type {ReadingProgress} from '@/features/library/models/types';
import {libraryGateway} from '@/services/library/libraryGateway';

interface MangaReaderInitialProgressState {
  bookId: string;
  enabled: boolean;
  isReady: boolean;
  restoreProgress: boolean;
  target: MangaReaderInitialProgressTarget | null;
}

export interface MangaReaderInitialProgressTarget {
  pageIndex: number;
  pageOffset: number;
  volumeId: string;
}

interface UseMangaReaderInitialProgressInput {
  bookId: string;
  enabled: boolean;
  restoreProgress: boolean;
}

export function useMangaReaderInitialProgress({
  bookId,
  enabled,
  restoreProgress,
}: UseMangaReaderInitialProgressInput) {
  const [state, setState] = useState<MangaReaderInitialProgressState>(() => ({
    bookId,
    enabled,
    isReady: !enabled || !restoreProgress,
    restoreProgress,
    target: null,
  }));
  const isCurrentState =
    state.bookId === bookId &&
    state.enabled === enabled &&
    state.restoreProgress === restoreProgress;

  useEffect(() => {
    if (!enabled || !restoreProgress) {
      setState({
        bookId,
        enabled,
        isReady: true,
        restoreProgress,
        target: null,
      });
      return;
    }

    let isCancelled = false;

    setState({
      bookId,
      enabled,
      isReady: false,
      restoreProgress,
      target: null,
    });

    async function loadInitialProgress() {
      try {
        const progress = await libraryGateway.getReadingProgress(bookId);

        if (!isCancelled) {
          setState({
            bookId,
            enabled,
            isReady: true,
            restoreProgress,
            target: progress ? toInitialProgressTarget(progress) : null,
          });
        }
      } catch {
        if (!isCancelled) {
          setState({
            bookId,
            enabled,
            isReady: true,
            restoreProgress,
            target: null,
          });
        }
      }
    }

    void loadInitialProgress();

    return () => {
      isCancelled = true;
    };
  }, [bookId, enabled, restoreProgress]);

  return {
    isReady: !enabled || !restoreProgress || (isCurrentState && state.isReady),
    target: isCurrentState ? state.target : null,
  };
}

function toInitialProgressTarget(progress: ReadingProgress): MangaReaderInitialProgressTarget {
  return {
    pageIndex: Math.max(progress.paragraphIndex, 0),
    pageOffset: Math.max(Math.trunc(progress.paragraphOffsetPx), 0),
    volumeId: progress.chapterId,
  };
}
