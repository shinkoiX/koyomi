import {useEffect, useRef, useState, type RefObject} from 'react';

import type {ReaderBookPayload, ReadingProgress} from '@/features/library/models/types';
import {captureReaderProgress, restoreReaderProgress} from '@/features/reader/models/readingProgress';
import type {ReaderScrollAxis} from '@/features/reader/models/readerScrollAxis';
import {libraryGateway} from '@/services/library/libraryGateway';

const progressSaveDelayMs = 800;

interface UseReadingProgressInput {
  bookId: string;
  enabled: boolean;
  isReaderLoading: boolean;
  readerData: ReaderBookPayload | null;
  readerRef: RefObject<HTMLDivElement | null>;
  restoreProgress: boolean;
  scrollAxis: ReaderScrollAxis;
  onRestoreChapter: (chapterId: string) => void;
}

export function useReadingProgress({
  bookId,
  enabled,
  isReaderLoading,
  readerData,
  readerRef,
  restoreProgress,
  scrollAxis,
  onRestoreChapter,
}: UseReadingProgressInput) {
  const [pendingRestoreProgress, setPendingRestoreProgress] = useState<ReadingProgress | null>(null);
  const hasLoadedRestoreProgressRef = useRef(false);
  const saveTimeoutRef = useRef<number | null>(null);
  const latestReaderDataRef = useRef<ReaderBookPayload | null>(readerData);

  useEffect(() => {
    latestReaderDataRef.current = readerData;
  }, [readerData]);

  useEffect(() => {
    hasLoadedRestoreProgressRef.current = false;
    setPendingRestoreProgress(null);
    clearScheduledSave();
  }, [bookId]);

  useEffect(() => {
    if (!enabled || !restoreProgress || hasLoadedRestoreProgressRef.current) {
      return;
    }

    let isCancelled = false;
    hasLoadedRestoreProgressRef.current = true;

    async function loadProgress() {
      try {
        const progress = await libraryGateway.getReadingProgress(bookId);

        if (isCancelled || !progress) {
          return;
        }

        setPendingRestoreProgress(progress);
        onRestoreChapter(progress.chapterId);
      } catch {
        // Progress restoration is best-effort; the reader should still open normally.
      }
    }

    void loadProgress();

    return () => {
      isCancelled = true;
    };
  }, [bookId, enabled, onRestoreChapter, restoreProgress]);

  useEffect(() => {
    if (!pendingRestoreProgress || isReaderLoading || readerData?.selectedChapterId !== pendingRestoreProgress.chapterId) {
      return;
    }

    const readerElement = readerRef.current;

    if (!readerElement) {
      return;
    }

    return restoreProgressAfterLayout(readerElement, pendingRestoreProgress, scrollAxis, () => {
      setPendingRestoreProgress(null);
    });
  }, [isReaderLoading, pendingRestoreProgress, readerData, readerRef, scrollAxis]);

  useEffect(() => {
    if (!enabled) {
      return;
    }

    const flushOnVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        flushProgress();
      }
    };

    document.addEventListener('visibilitychange', flushOnVisibilityChange);

    return () => {
      document.removeEventListener('visibilitychange', flushOnVisibilityChange);
      flushProgress();
      clearScheduledSave();
    };
  }, [bookId, enabled]);

  function scheduleProgressSave() {
    if (!enabled || isReaderLoading) {
      return;
    }

    clearScheduledSave();
    saveTimeoutRef.current = window.setTimeout(() => {
      saveTimeoutRef.current = null;
      void saveProgress();
    }, progressSaveDelayMs);
  }

  function flushProgress() {
    clearScheduledSave();
    void saveProgress();
  }

  async function saveProgress() {
    const progress = captureReaderProgress(readerRef.current, latestReaderDataRef.current, scrollAxis);

    if (!progress) {
      return;
    }

    try {
      await libraryGateway.updateReadingProgress(bookId, progress);
    } catch {
      // Saving progress should not interrupt reading.
    }
  }

  function clearScheduledSave() {
    if (saveTimeoutRef.current !== null) {
      window.clearTimeout(saveTimeoutRef.current);
      saveTimeoutRef.current = null;
    }
  }

  return {
    flushProgress,
    scheduleProgressSave,
  };
}

function restoreProgressAfterLayout(
  readerElement: HTMLDivElement,
  progress: ReadingProgress,
  scrollAxis: ReaderScrollAxis,
  onComplete: () => void,
) {
  let isCancelled = false;

  const restore = () => {
    if (isCancelled) {
      return;
    }

    restoreReaderProgress(
      readerElement,
      {
        chapterProgress: progress.chapterProgress,
        paragraphIndex: progress.paragraphIndex,
        paragraphOffsetPx: progress.paragraphOffsetPx,
      },
      scrollAxis,
    );
    onComplete();
  };

  let timeoutId: number | null = null;
  const frameId = window.requestAnimationFrame(() => {
    timeoutId = window.setTimeout(restore, 50);
  });

  return () => {
    isCancelled = true;
    window.cancelAnimationFrame(frameId);

    if (timeoutId !== null) {
      window.clearTimeout(timeoutId);
    }
  };
}
