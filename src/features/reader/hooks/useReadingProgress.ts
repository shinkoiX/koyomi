import {useEffect, useRef, useState, type RefObject} from 'react';

import type {ReaderBookPayload, ReadingProgress} from '@/features/library/models/types';
import {
  captureReaderProgress,
  getReaderPageRestoreAppliedEvent,
  restoreReaderProgress,
  type ReaderProgressMode,
} from '@/features/reader/models/readingProgress';
import {libraryGateway} from '@/services/library/libraryGateway';

const progressSaveDelayMs = 800;

interface UseReadingProgressInput {
  bookId: string;
  enabled: boolean;
  isReaderLoading: boolean;
  readerData: ReaderBookPayload | null;
  readerRef: RefObject<HTMLDivElement | null>;
  restoreProgress: boolean;
  progressMode: ReaderProgressMode;
  onRestoreChapter: (chapterId: string) => void;
}

export function useReadingProgress({
  bookId,
  enabled,
  isReaderLoading,
  readerData,
  readerRef,
  restoreProgress,
  progressMode,
  onRestoreChapter,
}: UseReadingProgressInput) {
  const [pendingRestoreProgress, setPendingRestoreProgress] = useState<ReadingProgress | null>(null);
  const [isRestoringProgress, setIsRestoringProgress] = useState(() => enabled && restoreProgress);
  const enabledRef = useRef(enabled);
  const hasLoadedRestoreProgressRef = useRef(false);
  const isReaderLoadingRef = useRef(isReaderLoading);
  const isRestoringProgressRef = useRef(isRestoringProgress);
  const progressModeRef = useRef(progressMode);
  const saveTimeoutRef = useRef<number | null>(null);
  const latestReaderDataRef = useRef<ReaderBookPayload | null>(readerData);

  enabledRef.current = enabled;
  isReaderLoadingRef.current = isReaderLoading;
  isRestoringProgressRef.current = isRestoringProgress;
  progressModeRef.current = progressMode;

  useEffect(() => {
    latestReaderDataRef.current = readerData;
  }, [readerData]);

  useEffect(() => {
    hasLoadedRestoreProgressRef.current = false;
    setPendingRestoreProgress(null);
    setIsRestoringProgress(enabled && restoreProgress);
    clearScheduledSave();
  }, [bookId, enabled, restoreProgress]);

  useEffect(() => {
    if (!enabled || !restoreProgress || hasLoadedRestoreProgressRef.current) {
      return;
    }

    let isCancelled = false;
    hasLoadedRestoreProgressRef.current = true;

    async function loadProgress() {
      try {
        const progress = await libraryGateway.getReadingProgress(bookId);

        if (isCancelled) {
          return;
        }

        if (!progress) {
          setIsRestoringProgress(false);
          return;
        }

        setPendingRestoreProgress(progress);
        onRestoreChapter(progress.chapterId);
      } catch {
        if (!isCancelled) {
          setIsRestoringProgress(false);
        }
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

    return restoreProgressAfterLayout(readerElement, pendingRestoreProgress, progressMode, () => {
      setPendingRestoreProgress(null);
      setIsRestoringProgress(false);
    });
  }, [isReaderLoading, pendingRestoreProgress, readerData, readerRef, progressMode]);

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
    if (shouldSkipProgressSave()) {
      return;
    }

    clearScheduledSave();
    saveTimeoutRef.current = window.setTimeout(() => {
      saveTimeoutRef.current = null;
      void saveProgress();
    }, progressSaveDelayMs);
  }

  function flushProgress() {
    if (shouldSkipProgressSave()) {
      return;
    }

    clearScheduledSave();
    void saveProgress();
  }

  async function saveProgress() {
    if (shouldSkipProgressSave()) {
      return;
    }

    const progress = captureReaderProgress(readerRef.current, latestReaderDataRef.current, progressModeRef.current);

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

  function shouldSkipProgressSave() {
    return !enabledRef.current || isReaderLoadingRef.current || isRestoringProgressRef.current;
  }

  return {
    flushProgress,
    isRestoringProgress,
    scheduleProgressSave,
  };
}

function restoreProgressAfterLayout(
  readerElement: HTMLDivElement,
  progress: ReadingProgress,
  progressMode: ReaderProgressMode,
  onComplete: () => void,
) {
  let isCancelled = false;
  let restoreAppliedEvent: string | null = null;
  let handlePageRestoreApplied: (() => void) | null = null;

  const restore = () => {
    if (isCancelled) {
      return;
    }

    restoreAppliedEvent = getReaderPageRestoreAppliedEvent(progressMode);

    if (restoreAppliedEvent) {
      handlePageRestoreApplied = () => {
        if (!isCancelled) {
          onComplete();
        }
      };
      readerElement.addEventListener(restoreAppliedEvent, handlePageRestoreApplied, {once: true});
    }

    restoreReaderProgress(
      readerElement,
      {
        chapterProgress: progress.chapterProgress,
        paragraphIndex: progress.paragraphIndex,
        paragraphOffsetPx: progress.paragraphOffsetPx,
      },
      progressMode,
    );

    if (!restoreAppliedEvent) {
      onComplete();
    }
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

    if (restoreAppliedEvent && handlePageRestoreApplied) {
      readerElement.removeEventListener(restoreAppliedEvent, handlePageRestoreApplied);
    }
  };
}
