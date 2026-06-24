import {useCallback, useEffect, useRef, useState, type RefObject} from 'react';

import type {ReaderAppearanceSettings} from '@/features/reader/config/appearanceSettings';
import {
  getReaderPageCount,
  getReaderPageMaxOffset,
  getReaderPageOffset,
  getReaderPageWidth,
  runAfterReaderPageTurnSettled,
} from '@/features/reader/models/readerPageTurn';

interface ReaderPageTurnProgress {
  currentPage: number;
  pageCount: number;
  pageProgress: number;
}

interface ReaderPageTurnMetrics {
  pageCount: number;
  pageWidth: number;
}

interface UseReaderPageTurnProgressInput {
  chapterParagraphs: string[];
  isEnabled: boolean;
  isLoading: boolean;
  readerAppearanceSettings: ReaderAppearanceSettings;
  readerRef: RefObject<HTMLDivElement | null>;
}

export function useReaderPageTurnProgress({
  chapterParagraphs,
  isEnabled,
  isLoading,
  readerAppearanceSettings,
  readerRef,
}: UseReaderPageTurnProgressInput) {
  const initialProgress: ReaderPageTurnProgress = {
    currentPage: 1,
    pageCount: 1,
    pageProgress: 1,
  };
  const [pageTurnProgress, setPageTurnProgress] = useState<ReaderPageTurnProgress>(initialProgress);
  const pageTurnProgressRef = useRef(initialProgress);
  const pageTurnMetricsRef = useRef<ReaderPageTurnMetrics>({
    pageCount: 1,
    pageWidth: 1,
  });
  const cancelScheduledUpdateRef = useRef<(() => void) | null>(null);

  const commitPageTurnProgress = useCallback((nextProgress: ReaderPageTurnProgress) => {
    const currentProgress = pageTurnProgressRef.current;

    if (
      currentProgress.currentPage === nextProgress.currentPage &&
      currentProgress.pageCount === nextProgress.pageCount &&
      Math.abs(currentProgress.pageProgress - nextProgress.pageProgress) < 0.001
    ) {
      return;
    }

    pageTurnProgressRef.current = nextProgress;
    setPageTurnProgress(nextProgress);
  }, []);

  const measurePageTurnProgress = useCallback((readerElement = readerRef.current) => {
    if (!readerElement) {
      return;
    }

    const pageWidth = getReaderPageWidth(readerElement);
    const pageCount = getReaderPageCount(readerElement);
    const metrics = {pageCount, pageWidth};
    pageTurnMetricsRef.current = metrics;
    commitPageTurnProgress(getCurrentPageTurnProgress(readerElement, metrics));
  }, [commitPageTurnProgress, readerRef]);

  const updatePageTurnProgress = useCallback((readerElement = readerRef.current) => {
    if (!readerElement) {
      return;
    }

    commitPageTurnProgress(getCurrentPageTurnProgress(readerElement, pageTurnMetricsRef.current));
  }, [commitPageTurnProgress, readerRef]);

  const schedulePageTurnProgressUpdate = useCallback((readerElement = readerRef.current) => {
    if (!readerElement) {
      return;
    }

    if (cancelScheduledUpdateRef.current) {
      cancelScheduledUpdateRef.current();
      cancelScheduledUpdateRef.current = null;
    }

    cancelScheduledUpdateRef.current = runAfterReaderPageTurnSettled(readerElement, () => {
      cancelScheduledUpdateRef.current = null;
      updatePageTurnProgress(readerElement);
    });
  }, [readerRef, updatePageTurnProgress]);

  const previewPageTurnProgress = useCallback((
    readerElement: HTMLDivElement,
    startPageIndex: number,
    targetPageIndex: number,
    offsetPx: number,
  ) => {
    const pageWidth = getReaderPageWidth(readerElement);
    const pageCount = getReaderPageCount(readerElement);
    const metrics = {pageCount, pageWidth};
    const viewportWidth = Math.max(readerElement.clientWidth, 1);
    const clampedOffset = Math.min(Math.max(offsetPx, -viewportWidth), viewportWidth);
    const dragProgress = Math.min(Math.abs(clampedOffset) / viewportWidth, 1);
    const pageProgress = startPageIndex + 1 + (targetPageIndex - startPageIndex) * dragProgress;
    pageTurnMetricsRef.current = metrics;
    commitPageTurnProgress({
      currentPage: clampPageNumber(Math.round(pageProgress), pageCount),
      pageCount,
      pageProgress: clampPageProgress(pageProgress, pageCount),
    });
  }, [commitPageTurnProgress]);

  useEffect(() => {
    if (!isEnabled || isLoading) {
      return;
    }

    const readerElement = readerRef.current;

    if (!readerElement) {
      return;
    }

    const contentElement = readerElement.querySelector<HTMLElement>('.reader-content');
    const resizeObserver = new ResizeObserver(() => {
      measurePageTurnProgress(readerElement);
    });

    resizeObserver.observe(readerElement);

    if (contentElement) {
      resizeObserver.observe(contentElement);
    }

    const frameId = window.requestAnimationFrame(() => {
      measurePageTurnProgress(readerElement);
    });

    return () => {
      resizeObserver.disconnect();
      window.cancelAnimationFrame(frameId);
    };
  }, [
    chapterParagraphs,
    isEnabled,
    isLoading,
    readerAppearanceSettings,
    readerRef,
    measurePageTurnProgress,
  ]);

  useEffect(() => () => {
    if (cancelScheduledUpdateRef.current) {
      cancelScheduledUpdateRef.current();
    }
  }, []);

  return {
    measurePageTurnProgress,
    pageTurnProgress,
    previewPageTurnProgress,
    schedulePageTurnProgressUpdate,
    updatePageTurnProgress,
  };
}

function getCurrentPageTurnProgress(
  readerElement: HTMLDivElement,
  metrics: ReaderPageTurnMetrics,
): ReaderPageTurnProgress {
  const maxOffset = getReaderPageMaxOffset(readerElement);
  const currentPage = getReaderPageOffset(readerElement) >= maxOffset - 1
    ? metrics.pageCount
    : Math.min(
      Math.round(getReaderPageOffset(readerElement) / metrics.pageWidth) + 1,
      metrics.pageCount,
    );

  return {
    currentPage,
    pageCount: metrics.pageCount,
    pageProgress: currentPage,
  };
}

function clampPageNumber(pageNumber: number, pageCount: number) {
  return Math.min(Math.max(pageNumber, 1), Math.max(pageCount, 1));
}

function clampPageProgress(pageProgress: number, pageCount: number) {
  return Math.min(Math.max(pageProgress, 1), Math.max(pageCount, 1));
}
