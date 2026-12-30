import {useCallback, useEffect, useRef, useState, type UIEvent} from 'react';

import type {NavigateFunction} from 'react-router-dom';

import {appRoutes} from '@/app/router/paths';
import {
  formatReaderAppearanceScopeResetConfirmation,
  restoreAppearanceProgressAfterLayout,
  shouldRestoreReaderPositionAfterAppearanceChange,
  type PendingAppearanceRestoreProgress,
} from '@/app/router/readerAppearanceRestore';
import {
  getReaderNavigationOffset,
  scrollReaderToEndAfterImagesSettle,
  scrollToReaderFragment,
} from '@/app/router/readerRouteNavigation';
import type {BookRouteState} from '@/app/router/routeNavigation';
import type {
  ReaderAppearanceSettingKey,
  ReaderAppearanceSettings,
} from '@/features/reader/config/appearanceSettings';
import {
  useReaderAppearanceSettings,
} from '@/features/reader/hooks/useReaderAppearanceSettings';
import type {ReaderAppearanceScope} from '@/features/reader/models/readerAppearanceSettings';
import {useReadingProgress} from '@/features/reader/hooks/useReadingProgress';
import {useReaderViewModel} from '@/features/reader/hooks/useReaderViewModel';
import {
  captureReaderProgress,
  readerVerticalPageTurnMode,
  type ReaderProgressMode,
} from '@/features/reader/models/readingProgress';
import {readerPageTurnMode} from '@/features/reader/models/readerPageTurn';
import {
  getReaderScrollAxis,
  isHorizontalPageTurnReader,
  isVerticalPageTurnReader,
  scrollReaderToStart,
} from '@/features/reader/models/readerScrollAxis';
import {hasAnyActiveReaderTextSelection} from '@/features/reader/models/textSelection';
import {toSeriesVolumeItems} from '@/features/reader/models/readerTocSections';
import {messages} from '@/i18n';
import type {ReaderDocumentGateway} from '@/services/library/readerGateway';

type PendingReaderScrollTarget =
  | {type: 'bottom'}
  | {type: 'fragment'; fragmentId: string}
  | {type: 'top'};

type PendingReaderPagePosition = 'first' | 'last' | 'keep';

interface ReaderRouteViewModelInput {
  backTo: string;
  book: {id: string; shelfId: string; title: string} | null;
  bookId: string;
  closeTo?: string | null;
  initialChapterId?: string | null;
  resumeChapterId?: string;
  initialIndex?: number;
  isTemporary?: boolean;
  navigate: NavigateFunction;
  onSelectSeriesBook?: (bookId: string) => void;
  readerGateway?: ReaderDocumentGateway;
  restoreProgress?: boolean;
}

export function useReaderRouteViewModel({
  backTo,
  book,
  bookId,
  closeTo = null,
  initialChapterId,
  resumeChapterId,
  initialIndex,
  isTemporary = false,
  navigate,
  onSelectSeriesBook,
  readerGateway,
  restoreProgress = false,
}: ReaderRouteViewModelInput) {
  const [showReaderUI, setShowReaderUI] = useState(false);
  const [isTocOpen, setIsTocOpen] = useState(false);
  const [tocParagraph, setTocParagraph] = useState(0);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [pendingAppearanceRestoreProgress, setPendingAppearanceRestoreProgress] =
    useState<PendingAppearanceRestoreProgress | null>(() => initialChapterId && initialIndex
      ? {chapterId: initialChapterId, paragraphIndex: initialIndex, paragraphOffsetPx: 0, chapterProgress: 0}
      : null);
  const [pendingReaderScrollTarget, setPendingReaderScrollTarget] = useState<PendingReaderScrollTarget | null>(null);
  const readerRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef(0);
  const readerInactivityTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isReaderEnabled = book !== null || isTemporary;
  const reader = useReaderViewModel({
    bookId,
    enabled: isReaderEnabled,
    gateway: readerGateway,
    initialChapterId: initialChapterId ?? resumeChapterId,
    useRoutePayloadCache: !isTemporary,
  });
  const readerAppearance = useReaderAppearanceSettings(
    bookId,
    book?.shelfId ?? null,
    isReaderEnabled,
    isTemporary,
  );
  const isReaderLoading = reader.isReaderLoading || !readerAppearance.isReady;
  const readerScrollAxis = getReaderScrollAxis(readerAppearance.settings);
  const isHorizontalPageTurnMode = isHorizontalPageTurnReader(readerAppearance.settings);
  const isVerticalPageTurnMode = isVerticalPageTurnReader(readerAppearance.settings);
  const readerProgressMode: ReaderProgressMode = isHorizontalPageTurnMode
    ? readerPageTurnMode
    : isVerticalPageTurnMode
      ? readerVerticalPageTurnMode
      : readerScrollAxis;
  const [horizontalPagePosition, setHorizontalPagePosition] = useState<PendingReaderPagePosition>('first');
  const [verticalPagePosition, setVerticalPagePosition] = useState<PendingReaderPagePosition>('first');
  const restoreReaderChapter = useCallback((chapterId: string) => {
    reader.goToChapter(chapterId);
  }, [reader.goToChapter]);
  const readingProgress = useReadingProgress({
    bookId,
    enabled: book !== null && readerAppearance.isReady,
    isReaderLoading,
    onRestoreChapter: restoreReaderChapter,
    readerData: reader.readerData,
    readerError: reader.readerError,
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
    if (!pendingReaderScrollTarget || isReaderLoading) {
      return;
    }

    const readerElement = readerRef.current;

    if (!readerElement) {
      return;
    }

    if (pendingReaderScrollTarget.type === 'top') {
      if (isHorizontalPageTurnMode) {
        setHorizontalPagePosition('first');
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

    if (isVerticalPageTurnMode) {
      setVerticalPagePosition('last');
      setPendingReaderScrollTarget(null);
      return;
    }

    if (isHorizontalPageTurnMode) {
      setHorizontalPagePosition('last');
      setPendingReaderScrollTarget(null);
      return;
    }

    return scrollReaderToEndAfterImagesSettle(readerElement, readerScrollAxis, () => {
      setPendingReaderScrollTarget(null);
    });
  }, [isHorizontalPageTurnMode, isReaderLoading, isVerticalPageTurnMode, pendingReaderScrollTarget, reader.readerData, readerProgressMode, readerScrollAxis]);

  useEffect(() => {
    if (
      !pendingAppearanceRestoreProgress ||
      isReaderLoading ||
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
    isReaderLoading,
    reader.readerData,
    readerAppearance.settings,
    readerProgressMode,
    readerScrollAxis,
  ]);

  const closeReader = () => {
    if (!book && !closeTo) {
      return;
    }

    void readingProgress.flushProgress();
    if (closeTo) {
      void navigate(closeTo);
      return;
    }

    if (book) {
      void navigate(appRoutes.book(book.id), {
        state: {
          backTo,
        } satisfies BookRouteState,
      });
    }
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

  const updateReaderAppearanceSetting = <K extends ReaderAppearanceSettingKey>(
    key: K,
    value: ReaderAppearanceSettings[K],
  ) => {
    const nextSettings = readerAppearance.getNextEffectiveSettings(key, value);

    if (shouldRestoreReaderPositionAfterAppearanceChange(readerAppearance.settings, nextSettings)) {
      captureAppearanceRestoreProgress();
    }

    readerAppearance.updateSetting(key, value);
  };

  const resetReaderAppearanceSettings = () => {
    const nextSettings = readerAppearance.getNextEffectiveSettingsAfterReset();

    if (shouldRestoreReaderPositionAfterAppearanceChange(readerAppearance.settings, nextSettings)) {
      captureAppearanceRestoreProgress();
    }

    readerAppearance.resetSettings();
  };

  const updateReaderAppearanceScope = (nextScope: ReaderAppearanceScope) => {
    const resetSummary = readerAppearance.getScopeResetSummary(nextScope);

    if (resetSummary && !globalThis.confirm(formatReaderAppearanceScopeResetConfirmation(resetSummary))) {
      return;
    }

    const nextSettings = readerAppearance.getNextEffectiveSettingsAfterScopeChange(nextScope);

    if (shouldRestoreReaderPositionAfterAppearanceChange(readerAppearance.settings, nextSettings)) {
      captureAppearanceRestoreProgress();
    }

    readerAppearance.updateScope(nextScope);
  };

  const navigation = reader.readerData?.navigation;
  const rawChapters = reader.readerData?.chapters ?? [];
  const hasExplicitNavigation = Array.isArray(navigation) && navigation.length > 0;
  const hasImplicitSingleChapter = Array.isArray(navigation) && navigation.length === 0 && rawChapters.length <= 1;
  const hasToc = hasExplicitNavigation || (!hasImplicitSingleChapter && rawChapters.length > 1);
  const activeEntry = hasExplicitNavigation
    ? navigation.filter((entry) => entry.chapterId === reader.readerData?.selectedChapterId && entry.index <= tocParagraph).at(-1)
    : undefined;
  const chapters = hasExplicitNavigation
    ? navigation.map((entry, index) => ({
      id: String(index), title: entry.title, isActive: entry === activeEntry,
    }))
    : hasImplicitSingleChapter
      ? []
      : rawChapters.map((chapter) => ({
        id: chapter.id,
        isActive: chapter.id === reader.readerData?.selectedChapterId,
        majorTitle: chapter.majorTitle,
        title: chapter.title,
      }));
  const seriesVolumes = isTemporary
    ? []
    : toSeriesVolumeItems(reader.readerData?.series, bookId, messages.book.volumeNumber);
  const activeChapterIndex = reader.readerData
    ? reader.readerData.chapters.findIndex((chapter) => chapter.id === reader.readerData.selectedChapterId)
    : -1;
  const previousChapterId = activeChapterIndex > 0 ? reader.readerData?.chapters[activeChapterIndex - 1]?.id ?? null : null;
  const nextChapterId = activeChapterIndex >= 0 && reader.readerData && activeChapterIndex < reader.readerData.chapters.length - 1
    ? reader.readerData.chapters[activeChapterIndex + 1]?.id ?? null
    : null;

  return {
    book,
    flushProgress: readingProgress.flushProgress,
    continuation: book && reader.readerData && !isTemporary && !isReaderLoading && !reader.readerError &&
      !readingProgress.isRestoringProgress && activeChapterIndex >= 0 &&
      (previousChapterId === null || nextChapterId === null) ? {
        atEnd: nextChapterId === null,
        atStart: previousChapterId === null,
        revision: reader.readerData.contentRevision,
        canPreload: reader.canPreload,
        flushProgress: () => {
          void readingProgress.flushProgress();
        },
        finishBook: readingProgress.finishBook,
      } : null,
    bookStylesheet: reader.readerData?.bookStylesheet ?? null,
    readerOverlayProps: {
      activeBook: isTemporary
        ? {title: reader.readerData?.title || messages.header.brand}
        : book,
      bookId,
      chapterCacheVersion: reader.chapterCacheVersion,
      chapterId: reader.readerData?.selectedChapterId ?? '',
      chapterParagraphs: reader.readerData?.chapterParagraphs ?? [],
      chapterTitle: reader.readerData?.selectedChapterTitle ?? messages.reader.chapterTitleFallback,
      chapters,
      error: reader.readerError,
      getCachedChapterEntry: reader.getCachedChapterEntry,
      hasToc,
      horizontalPagePosition,
      isLoading: isReaderLoading,
      isNextChapterAvailable: nextChapterId !== null,
      isOpen: true,
      isPageTurnMode: isHorizontalPageTurnMode,
      isRestoringProgress: readingProgress.isRestoringProgress,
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
        setHorizontalPagePosition('first');
        setVerticalPagePosition('first');
        readingProgress.flushProgress();
        hideReaderUI();
        reader.goToChapter(nextChapterId);
      },
      onOpenSettings: () => setIsSettingsOpen(true),
      onOpenToc: () => {
        if (navigation?.length) {
          setTocParagraph(captureReaderProgress(readerRef.current, reader.readerData, readerProgressMode)?.paragraphIndex ?? 0);
        }
        setIsTocOpen(true);
      },
      onPreviousChapter: () => {
        if (!previousChapterId) {
          return;
        }

        setPendingReaderScrollTarget({type: 'bottom'});
        setHorizontalPagePosition('last');
        setVerticalPagePosition('last');
        readingProgress.flushProgress();
        hideReaderUI();
        reader.goToChapter(previousChapterId);
      },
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
      onRetry: reader.retryReader,
      onResetReaderAppearanceSettings: resetReaderAppearanceSettings,
      onUpdateReaderAppearanceScope: updateReaderAppearanceScope,
      onSelectChapter: (id: string) => {
        const entry = navigation?.length ? navigation[Number(id)] : undefined;
        const chapterId = entry?.chapterId ?? id;
        setIsTocOpen(false);
        setPendingAppearanceRestoreProgress(entry ? {
          chapterId, paragraphIndex: entry.index, paragraphOffsetPx: 0, chapterProgress: 0,
        } : null);
        setPendingReaderScrollTarget({type: 'top'});
        setHorizontalPagePosition('first');
        setVerticalPagePosition('first');
        readingProgress.flushProgress();
        hideReaderUI();
        reader.goToChapter(chapterId);
      },
      onSelectVolume: onSelectSeriesBook,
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
      readerAppearanceEditorSettings: readerAppearance.editorSettings,
      readerAppearanceScope: readerAppearance.scope,
      readerAppearanceSettings: readerAppearance.settings,
      readerRef,
      showReaderUI,
      showReaderAppearanceScopeSelector: !isTemporary,
      verticalPagePosition,
      volumes: seriesVolumes,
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
      if (hasAnyActiveReaderTextSelection(readerRef.current)) {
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
