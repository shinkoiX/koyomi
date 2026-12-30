import {useEffect, useRef, useState, type RefObject} from 'react';

import type {ReaderBookPayload, ReadingProgress} from '@/features/library/models/types';
import {
  captureReaderProgress,
  getReaderPageRestoreAppliedEvent,
  isSingleReaderPage,
  restoreReaderProgress,
  type ReaderProgressMode,
} from '@/features/reader/models/readingProgress';
import {getReadingProgressRestoreDecision} from '@/features/reader/models/readingProgressRestore';
import {libraryGateway} from '@/services/library/libraryGateway';
import {useReadingProgressSaveQueue} from './useReadingProgressSaveQueue';

const progressSaveDelayMs = 800;

interface UseReadingProgressInput {
  bookId: string;
  enabled: boolean;
  isReaderLoading: boolean;
  readerError: string | null;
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
  readerError,
  readerData,
  readerRef,
  restoreProgress,
  progressMode,
  onRestoreChapter,
}: UseReadingProgressInput) {
  const [pendingRestoreProgress, setPendingRestoreProgress] = useState<ReadingProgress | null>(null);
  const [isRestoringProgress, setIsRestoringProgress] = useState(() => enabled && restoreProgress);
  const restoredEnd = useRef<ReadingProgress | null>(null);
  const enabledRef = useRef(enabled);
  const hasLoadedRestoreProgressRef = useRef(false);
  const isReaderLoadingRef = useRef(isReaderLoading);
  const isRestoringProgressRef = useRef(isRestoringProgress);
  const progressModeRef = useRef(progressMode);
  const saveTimeoutRef = useRef<number | null>(null);
  const latestReaderDataRef = useRef<ReaderBookPayload | null>(readerData);
  const progressSaveQueue = useReadingProgressSaveQueue();

  enabledRef.current = enabled;
  isReaderLoadingRef.current = isReaderLoading;
  isRestoringProgressRef.current = isRestoringProgress;
  progressModeRef.current = progressMode;

  useEffect(() => {
    latestReaderDataRef.current = readerData;
  }, [readerData]);

  useEffect(() => {
    isRestoringProgressRef.current = enabled && restoreProgress;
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
        const progress = await libraryGateway.loadInitialReadingProgress(bookId);

        if (isCancelled) {
          return;
        }

        if (!progress) {
          progressSaveQueue.setServerProgress(bookId, null);
          completeProgressRestore();
          return;
        }

        progressSaveQueue.setServerProgress(bookId, progress);
        setPendingRestoreProgress(progress);
        onRestoreChapter(progress.chapterId);
      } catch {
        if (!isCancelled) {
          completeProgressRestore();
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
    if (!pendingRestoreProgress || isReaderLoading) {
      return;
    }

    const restoreDecision = getReadingProgressRestoreDecision(pendingRestoreProgress, readerData);

    if (readerError || restoreDecision === 'discard') {
      completeProgressRestore();
      return;
    }

    if (restoreDecision !== 'apply') {
      return;
    }

    const readerElement = readerRef.current;

    if (!readerElement) {
      return;
    }

    restoredEnd.current = pendingRestoreProgress.bookProgress === 1 ? pendingRestoreProgress : null;
    return restoreProgressAfterLayout(readerElement, pendingRestoreProgress, progressMode, () => {
      completeProgressRestore();
    });
  }, [isReaderLoading, pendingRestoreProgress, readerData, readerError, readerRef, progressMode]);

  useEffect(() => {
    if (!enabled) {
      return;
    }

    const flushOnVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        flushProgress();
        return;
      }

      clearScheduledSave();
      isRestoringProgressRef.current = true;
      setIsRestoringProgress(true);
      void refreshProgressAfterForeground();
    };

    async function refreshProgressAfterForeground() {
      try {
        const progress = await libraryGateway.refreshReadingProgress(bookId);
        progressSaveQueue.setServerProgress(bookId, progress);
        const currentProgress = captureReaderProgress(
          readerRef.current,
          latestReaderDataRef.current,
          progressModeRef.current,
        );

        if (!progress || isSameReaderPosition(progress, currentProgress)) {
          completeProgressRestore();
          return;
        }

        setPendingRestoreProgress(progress);
        onRestoreChapter(progress.chapterId);
      } catch {
        completeProgressRestore();
      }
    }

    document.addEventListener('visibilitychange', flushOnVisibilityChange);

    return () => {
      document.removeEventListener('visibilitychange', flushOnVisibilityChange);
      flushProgress();
      clearScheduledSave();
    };
  }, [bookId, enabled, onRestoreChapter, readerRef]);

  function scheduleProgressSave() {
    if (shouldSkipProgressSave()) {
      return;
    }

    clearScheduledSave();
    saveTimeoutRef.current = window.setTimeout(() => {
      saveTimeoutRef.current = null;
      saveProgress();
    }, progressSaveDelayMs);
  }

  function flushProgress() {
    if (shouldSkipProgressSave()) {
      return;
    }

    clearScheduledSave();
    saveProgress();
  }

  function saveProgress(terminal = false) {
    if (shouldSkipProgressSave()) {
      return;
    }

    const progress = captureReaderProgress(readerRef.current, latestReaderDataRef.current, progressModeRef.current);

    if (!progress) {
      return;
    }

    if (terminal) return progressSaveQueue.finish({bookId, progress});
    const end = restoredEnd.current;
    if (end && end.chapterId === progress.chapterId && end.contentRevision === progress.contentRevision &&
      readerRef.current && isSingleReaderPage(readerRef.current, progressModeRef.current)) return;
    restoredEnd.current = null;
    progressSaveQueue.enqueue({bookId, progress});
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

  function completeProgressRestore() {
    isRestoringProgressRef.current = false;
    setPendingRestoreProgress(null);
    setIsRestoringProgress(false);
  }

  return {
    finishBook: () => {
      clearScheduledSave();
      return saveProgress(true);
    },
    flushProgress,
    isRestoringProgress,
    scheduleProgressSave,
  };
}

function isSameReaderPosition(
  progress: ReadingProgress,
  current: ReturnType<typeof captureReaderProgress>,
) {
  return current !== null &&
    progress.contentRevision === current.contentRevision &&
    progress.chapterId === current.chapterId &&
    progress.paragraphIndex === current.paragraphIndex &&
    progress.paragraphOffsetPx === current.paragraphOffsetPx &&
    progress.chapterProgress === current.chapterProgress;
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

    restoreReaderProgress(readerElement, progress, progressMode);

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
