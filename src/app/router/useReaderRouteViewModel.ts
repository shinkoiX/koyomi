import {useCallback, useEffect, useRef, useState, type UIEvent} from 'react';

import type {NavigateFunction} from 'react-router-dom';

import {appRoutes} from '@/app/router/paths';
import type {BookRouteState} from '@/app/router/routeNavigation';
import type {LibraryBook} from '@/features/library/models/types';
import type {
  ReaderAppearanceSettingKey,
  ReaderAppearanceSettings,
} from '@/features/reader/config/appearanceSettings';
import {useReaderAppearanceSettings} from '@/features/reader/hooks/useReaderAppearanceSettings';
import {useReadingProgress} from '@/features/reader/hooks/useReadingProgress';
import {useReaderViewModel} from '@/features/reader/hooks/useReaderViewModel';
import {
  captureReaderProgress,
  readerVerticalPageTurnMode,
  restoreReaderProgress,
  type ReaderProgressMode,
} from '@/features/reader/models/readingProgress';
import {
  getReaderPageOffset,
  getReaderPageWidth,
  isReaderAtFirstPage,
  isReaderAtLastPage,
  isReaderPageTurnTransitioning,
  readerPageTurnMode,
  scrollReaderPageTurnToEnd,
  scrollReaderPageTurnToStart,
  scrollReaderToNextPage,
  scrollReaderToPage,
  scrollReaderToPreviousPage,
  turnReaderPageToAdjacentChapter,
} from '@/features/reader/models/readerPageTurn';
import {
  getReaderScrollAxis,
  getReaderScrollOffset,
  isHorizontalPageTurnReader,
  isVerticalPageTurnReader,
  scrollReaderToEnd,
  scrollReaderToOffset,
  scrollReaderToStart,
  type ReaderScrollAxis,
} from '@/features/reader/models/readerScrollAxis';
import {hasActiveReaderTextSelection} from '@/features/reader/models/textSelection';
import {messages} from '@/i18n';

type PendingReaderScrollTarget =
  | {type: 'bottom'}
  | {type: 'fragment'; fragmentId: string}
  | {type: 'top'};

type PendingReaderPagePosition = 'first' | 'last' | 'keep';

interface PendingAppearanceRestoreProgress {
  chapterId: string;
  chapterProgress: number;
  paragraphIndex: number;
  paragraphOffsetPx: number;
}

interface ReaderRouteViewModelInput {
  backTo: string;
  book: LibraryBook | null;
  bookId: string;
  closeTo?: string | null;
  initialChapterId?: string | null;
  navigate: NavigateFunction;
  restoreProgress?: boolean;
}

export function useReaderRouteViewModel({
  backTo,
  book,
  bookId,
  closeTo = null,
  initialChapterId,
  navigate,
  restoreProgress = false,
}: ReaderRouteViewModelInput) {
  const [showReaderUI, setShowReaderUI] = useState(false);
  const [isTocOpen, setIsTocOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [pendingAppearanceRestoreProgress, setPendingAppearanceRestoreProgress] =
    useState<PendingAppearanceRestoreProgress | null>(null);
  const [pendingReaderScrollTarget, setPendingReaderScrollTarget] = useState<PendingReaderScrollTarget | null>(null);
  const readerRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef(0);
  const readerInactivityTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reader = useReaderViewModel({
    bookId,
    enabled: book !== null,
    initialChapterId,
  });
  const readerAppearance = useReaderAppearanceSettings(bookId, book !== null);
  const readerScrollAxis = getReaderScrollAxis(readerAppearance.settings);
  const isHorizontalPageTurnMode = isHorizontalPageTurnReader(readerAppearance.settings);
  const isVerticalPageTurnMode = isVerticalPageTurnReader(readerAppearance.settings);
  const readerProgressMode: ReaderProgressMode = isHorizontalPageTurnMode
    ? readerPageTurnMode
    : isVerticalPageTurnMode
      ? readerVerticalPageTurnMode
      : readerScrollAxis;
  const [verticalPagePosition, setVerticalPagePosition] = useState<PendingReaderPagePosition>('first');
  const restoreReaderChapter = useCallback((chapterId: string) => {
    reader.goToChapter(chapterId);
  }, [reader.goToChapter]);
  const readingProgress = useReadingProgress({
    bookId,
    enabled: book !== null,
    isReaderLoading: reader.isReaderLoading,
    onRestoreChapter: restoreReaderChapter,
    readerData: reader.readerData,
    readerRef,
    restoreProgress: restoreProgress && !initialChapterId,
    progressMode: readerProgressMode,
  });

  useEffect(() => {
    scheduleReaderUiHide();

    return () => {
      clearReaderUiHideTimer();
    };
  }, []);

  useEffect(() => {
    if (!pendingReaderScrollTarget || reader.isReaderLoading) {
      return;
    }

    const readerElement = readerRef.current;

    if (!readerElement) {
      return;
    }

    if (pendingReaderScrollTarget.type === 'top') {
      if (isHorizontalPageTurnMode) {
        scrollReaderPageTurnToStart(readerElement);
        setPendingReaderScrollTarget(null);
        return;
      }

      if (isVerticalPageTurnMode) {
        setVerticalPagePosition('first');
        setPendingReaderScrollTarget(null);
        return;
      }

      scrollReaderToStart(readerElement, readerScrollAxis);
      setPendingReaderScrollTarget(null);
      return;
    }

    if (pendingReaderScrollTarget.type === 'fragment') {
      scrollToReaderFragment(readerElement, pendingReaderScrollTarget.fragmentId, readerProgressMode);
      setPendingReaderScrollTarget(null);
      return;
    }

    if (isHorizontalPageTurnMode) {
      return scrollReaderPageTurnToEndAfterImagesSettle(readerElement, () => {
        setPendingReaderScrollTarget(null);
      });
    }

    if (isVerticalPageTurnMode) {
      setVerticalPagePosition('last');
      setPendingReaderScrollTarget(null);
      return;
    }

    return scrollReaderToEndAfterImagesSettle(readerElement, readerScrollAxis, () => {
      setPendingReaderScrollTarget(null);
    });
  }, [isHorizontalPageTurnMode, isVerticalPageTurnMode, pendingReaderScrollTarget, reader.isReaderLoading, reader.readerData, readerProgressMode, readerScrollAxis]);

  useEffect(() => {
    if (
      !pendingAppearanceRestoreProgress ||
      reader.isReaderLoading ||
      reader.readerData?.selectedChapterId !== pendingAppearanceRestoreProgress.chapterId
    ) {
      return;
    }

    const readerElement = readerRef.current;

    if (!readerElement) {
      return;
    }

    return restoreAppearanceProgressAfterLayout(
      readerElement,
      pendingAppearanceRestoreProgress,
      readerProgressMode,
      () => {
        scrollRef.current = getReaderNavigationOffset(readerElement, readerProgressMode);
        setPendingAppearanceRestoreProgress(null);
      },
    );
  }, [
    pendingAppearanceRestoreProgress,
    reader.isReaderLoading,
    reader.readerData,
    readerAppearance.settings,
    readerProgressMode,
    readerScrollAxis,
  ]);

  const closeReader = () => {
    if (!book) {
      return;
    }

    readingProgress.flushProgress();
    if (closeTo) {
      navigate(closeTo);
      return;
    }

    navigate(appRoutes.book(book.id), {
      state: {
        backTo,
      } satisfies BookRouteState,
    });
  };

  const hideReaderUI = () => {
    clearReaderUiHideTimer();
    setShowReaderUI(false);
  };

  const resetReaderUiHideTimer = () => {
    clearReaderUiHideTimer();
    scheduleReaderUiHide();
  };

  const handleReaderScroll = (event: UIEvent<HTMLDivElement>) => {
    resetReaderUiHideTimer();
    readingProgress.scheduleProgressSave();
    const currentScrollOffset = getReaderNavigationOffset(event.currentTarget, readerProgressMode);

    if (!isHorizontalPageTurnMode && !isVerticalPageTurnMode && currentScrollOffset > scrollRef.current + 20) {
      hideReaderUI();
      scrollRef.current = currentScrollOffset;
      return;
    }

    if (currentScrollOffset < scrollRef.current - 20) {
      scrollRef.current = currentScrollOffset;
      return;
    }

    if (isHorizontalPageTurnMode) {
      scrollRef.current = currentScrollOffset;
    }
  };

  const goToNextReaderPage = () => {
    const readerElement = readerRef.current;

    if (!readerElement || reader.isReaderLoading || isReaderPageTurnTransitioning(readerElement)) {
      return;
    }

    resetReaderUiHideTimer();
    readingProgress.scheduleProgressSave();

    if (!isReaderAtLastPage(readerElement)) {
      scrollReaderToNextPage(readerElement, 'smooth');
      return;
    }

    if (!nextChapterId) {
      return;
    }

    setPendingReaderScrollTarget({type: 'top'});
    readingProgress.flushProgress();
    hideReaderUI();
    turnReaderPageToAdjacentChapter(readerElement, 'next', () => reader.goToChapter(nextChapterId));
  };

  const goToPreviousReaderPage = () => {
    const readerElement = readerRef.current;

    if (!readerElement || reader.isReaderLoading || isReaderPageTurnTransitioning(readerElement)) {
      return;
    }

    resetReaderUiHideTimer();
    readingProgress.scheduleProgressSave();

    if (!isReaderAtFirstPage(readerElement)) {
      scrollReaderToPreviousPage(readerElement, 'smooth');
      return;
    }

    if (!previousChapterId) {
      return;
    }

    setPendingReaderScrollTarget({type: 'bottom'});
    readingProgress.flushProgress();
    hideReaderUI();
    turnReaderPageToAdjacentChapter(readerElement, 'previous', () => reader.goToChapter(previousChapterId));
  };

  const updateReaderAppearanceSetting = <K extends ReaderAppearanceSettingKey>(
    key: K,
    value: ReaderAppearanceSettings[K],
  ) => {
    const nextSettings = {
      ...readerAppearance.settings,
      [key]: value,
    };

    if (shouldRestoreReaderPositionAfterAppearanceChange(readerAppearance.settings, nextSettings)) {
      captureAppearanceRestoreProgress();
    }

    readerAppearance.updateBookSetting(key, value);
  };

  const resetReaderAppearanceSettings = () => {
    captureAppearanceRestoreProgress();
    readerAppearance.resetBookSettings();
  };

  const chapters = reader.readerData?.chapters.map((chapter) => ({
    id: chapter.id,
    isActive: chapter.id === reader.readerData.selectedChapterId,
    majorTitle: chapter.majorTitle,
    title: chapter.title,
  })) ?? [];
  const activeChapterIndex = reader.readerData
    ? reader.readerData.chapters.findIndex((chapter) => chapter.id === reader.readerData.selectedChapterId)
    : -1;
  const previousChapterId = activeChapterIndex > 0 ? reader.readerData?.chapters[activeChapterIndex - 1]?.id ?? null : null;
  const nextChapterId = activeChapterIndex >= 0 && reader.readerData && activeChapterIndex < reader.readerData.chapters.length - 1
    ? reader.readerData.chapters[activeChapterIndex + 1]?.id ?? null
    : null;

  return {
    book,
    readerOverlayProps: {
      activeBook: book,
      bookId,
      chapterCacheVersion: reader.chapterCacheVersion,
      chapterId: reader.readerData?.selectedChapterId ?? '',
      chapterParagraphs: reader.readerData?.chapterParagraphs ?? [],
      chapterTitle: reader.readerData?.selectedChapterTitle ?? messages.reader.chapterTitleFallback,
      chapters,
      error: reader.readerError,
      getCachedChapterEntry: reader.getCachedChapterEntry,
      isLoading: reader.isReaderLoading,
      isNextChapterAvailable: nextChapterId !== null,
      isOpen: true,
      isPageTurnMode: isHorizontalPageTurnMode,
      isVerticalPageTurnMode,
      isPreviousChapterAvailable: previousChapterId !== null,
      isSettingsOpen,
      isTocOpen,
      nextChapterId,
      onCloseReader: closeReader,
      onCloseSettings: () => setIsSettingsOpen(false),
      onCloseToc: () => setIsTocOpen(false),
      onNextChapter: () => {
        if (!nextChapterId) {
          return;
        }

        setPendingReaderScrollTarget({type: 'top'});
        setVerticalPagePosition('first');
        readingProgress.flushProgress();
        hideReaderUI();
        reader.goToChapter(nextChapterId);
      },
      onOpenSettings: () => setIsSettingsOpen(true),
      onOpenToc: () => setIsTocOpen(true),
      onPreviousChapter: () => {
        if (!previousChapterId) {
          return;
        }

        setPendingReaderScrollTarget({type: 'bottom'});
        setVerticalPagePosition('last');
        readingProgress.flushProgress();
        hideReaderUI();
        reader.goToChapter(previousChapterId);
      },
      onPreviousPageTurn: goToPreviousReaderPage,
      onReaderActivity: resetReaderUiHideTimer,
      onReaderLinkClick: ({chapterId, fragmentId}: {chapterId: string; fragmentId: string | null}) => {
        if (chapterId === reader.readerData?.selectedChapterId) {
          setPendingReaderScrollTarget(fragmentId ? {type: 'fragment', fragmentId} : null);
          resetReaderUiHideTimer();
          return;
        }

        setPendingReaderScrollTarget(fragmentId ? {type: 'fragment', fragmentId} : {type: 'top'});
        hideReaderUI();
        reader.goToChapter(chapterId);
      },
      onReaderScroll: handleReaderScroll,
      onReaderProgressChange: readingProgress.scheduleProgressSave,
      onNextPageTurn: goToNextReaderPage,
      onRetry: reader.retryReader,
      onResetReaderAppearanceSettings: resetReaderAppearanceSettings,
      onSelectChapter: (chapterId: string) => {
        setIsTocOpen(false);
        setPendingReaderScrollTarget({type: 'top'});
        setVerticalPagePosition('first');
        readingProgress.flushProgress();
        hideReaderUI();
        reader.goToChapter(chapterId);
      },
      onShowReaderUI: () => {
        setShowReaderUI((current) => {
          const next = !current;

          if (next) {
            resetReaderUiHideTimer();
          } else {
            clearReaderUiHideTimer();
          }

          return next;
        });
      },
      onUpdateReaderAppearanceSetting: updateReaderAppearanceSetting,
      previousChapterId,
      readerAppearanceSettings: readerAppearance.settings,
      readerRef,
      showReaderUI,
      verticalPagePosition,
    },
  };

  function clearReaderUiHideTimer() {
    if (readerInactivityTimeoutRef.current) {
      clearTimeout(readerInactivityTimeoutRef.current);
      readerInactivityTimeoutRef.current = null;
    }
  }

  function scheduleReaderUiHide() {
    readerInactivityTimeoutRef.current = setTimeout(() => {
      if (hasActiveReaderTextSelection(readerRef.current)) {
        return;
      }

      setShowReaderUI(false);
    }, 2000);
  }

  function captureAppearanceRestoreProgress() {
    const progress = captureReaderProgress(readerRef.current, reader.readerData, readerProgressMode);

    if (!progress) {
      return;
    }

    setPendingAppearanceRestoreProgress({
      chapterId: progress.chapterId,
      chapterProgress: progress.chapterProgress,
      paragraphIndex: progress.paragraphIndex,
      paragraphOffsetPx: 0,
    });
  }
}

function shouldRestoreReaderPositionAfterAppearanceChange(
  currentSettings: ReaderAppearanceSettings,
  nextSettings: ReaderAppearanceSettings,
) {
  return currentSettings.readingDirection !== nextSettings.readingDirection ||
    currentSettings.readingMode !== nextSettings.readingMode;
}

function restoreAppearanceProgressAfterLayout(
  readerElement: HTMLDivElement,
  progress: PendingAppearanceRestoreProgress,
  progressMode: ReaderProgressMode,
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
      progressMode,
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

function scrollToReaderFragment(
  readerElement: HTMLDivElement,
  fragmentId: string,
  progressMode: ReaderProgressMode,
) {
  if (progressMode === readerVerticalPageTurnMode) {
    readerElement.dataset.readerVerticalTargetFragment = fragmentId;
    readerElement.dispatchEvent(new CustomEvent('reader-vertical-page-fragment'));
    return;
  }

  const targetElement = readerElement.querySelector<HTMLElement>(
    `#${escapeCssIdentifier(fragmentId)}`,
  );

  if (!targetElement) {
    return;
  }

  const readerRect = readerElement.getBoundingClientRect();
  const targetRect = targetElement.getBoundingClientRect();

  if (progressMode === readerPageTurnMode) {
    const targetOffset = getReaderPageOffset(readerElement) + targetRect.left - readerRect.left;

    scrollReaderToPage(
      readerElement,
      Math.floor(targetOffset / getReaderPageWidth(readerElement)),
      'smooth',
    );
    return;
  }

  if (progressMode === 'horizontal') {
    scrollReaderToOffset(
      readerElement,
      progressMode,
      getReaderScrollOffset(readerElement, progressMode) + (readerRect.right - targetRect.right) - 24,
      'smooth',
    );
    return;
  }

  const nextTop = readerElement.scrollTop + (targetRect.top - readerRect.top) - 24;

  readerElement.scrollTo({
    top: Math.max(nextTop, 0),
    behavior: 'smooth',
  });
}

function getReaderNavigationOffset(readerElement: HTMLDivElement, progressMode: ReaderProgressMode) {
  if (progressMode === readerPageTurnMode) {
    return getReaderPageOffset(readerElement);
  }

  if (progressMode === readerVerticalPageTurnMode) {
    return Number(readerElement.dataset.readerVerticalPageIndex ?? 0);
  }

  return getReaderScrollOffset(readerElement, progressMode);
}

function scrollReaderPageTurnToEndAfterImagesSettle(
  readerElement: HTMLDivElement,
  onComplete: () => void,
) {
  let isCancelled = false;
  let animationFrameId: number | null = null;
  let lastScrollWidth = -1;
  let stableFrameCount = 0;
  const requiredStableFrameCount = 3;

  const getImages = () => Array.from(readerElement.querySelectorAll('img')) as HTMLImageElement[];

  const hasIncompleteImages = () => getImages().some((imageElement) => !imageElement.complete);

  const complete = () => {
    if (isCancelled) {
      return;
    }

    isCancelled = true;
    scrollReaderPageTurnToEnd(readerElement);
    onComplete();
  };

  const scheduleNextFrame = () => {
    animationFrameId = requestAnimationFrame(checkSettled);
  };

  const checkSettled = () => {
    if (isCancelled) {
      return;
    }

    scrollReaderPageTurnToEnd(readerElement);

    if (readerElement.scrollWidth === lastScrollWidth && !hasIncompleteImages()) {
      stableFrameCount += 1;
    } else {
      stableFrameCount = 0;
      lastScrollWidth = readerElement.scrollWidth;
    }

    if (stableFrameCount >= requiredStableFrameCount) {
      complete();
      return;
    }

    scheduleNextFrame();
  };

  scheduleNextFrame();

  const fallbackTimeoutId = window.setTimeout(() => {
    complete();
  }, 1500);

  return () => {
    isCancelled = true;
    window.clearTimeout(fallbackTimeoutId);

    if (animationFrameId !== null) {
      cancelAnimationFrame(animationFrameId);
    }
  };
}

function scrollReaderToEndAfterImagesSettle(
  readerElement: HTMLDivElement,
  scrollAxis: ReaderScrollAxis,
  onComplete: () => void,
) {
  let isCancelled = false;
  let animationFrameId: number | null = null;
  let lastScrollHeight = -1;
  let stableFrameCount = 0;
  const requiredStableFrameCount = 3;

  const scrollToEnd = () => scrollReaderToEnd(readerElement, scrollAxis);

  const getImages = () => Array.from(readerElement.querySelectorAll('img')) as HTMLImageElement[];

  const hasIncompleteImages = () => getImages().some((imageElement) => !imageElement.complete);

  const complete = () => {
    if (isCancelled) {
      return;
    }

    isCancelled = true;
    scrollToEnd();
    onComplete();
  };

  const scheduleNextFrame = () => {
    animationFrameId = requestAnimationFrame(checkSettled);
  };

  const checkSettled = () => {
    if (isCancelled) {
      return;
    }

    scrollToEnd();

    const currentScrollHeight = scrollAxis === 'horizontal' ? readerElement.scrollWidth : readerElement.scrollHeight;

    if (currentScrollHeight === lastScrollHeight && !hasIncompleteImages()) {
      stableFrameCount += 1;
    } else {
      stableFrameCount = 0;
      lastScrollHeight = currentScrollHeight;
    }

    if (stableFrameCount >= requiredStableFrameCount) {
      complete();
      return;
    }

    scheduleNextFrame();
  };

  scheduleNextFrame();

  const fallbackTimeoutId = window.setTimeout(() => {
    complete();
  }, 1500);

  return () => {
    isCancelled = true;
    window.clearTimeout(fallbackTimeoutId);

    if (animationFrameId !== null) {
      cancelAnimationFrame(animationFrameId);
    }
  };
}

function escapeCssIdentifier(value: string) {
  return value.replace(/[^a-zA-Z0-9_-]/g, (character) => `\\${character}`);
}
