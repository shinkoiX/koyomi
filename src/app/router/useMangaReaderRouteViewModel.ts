import {useEffect, useRef, useState, type UIEvent} from 'react';

import type {NavigateFunction} from 'react-router-dom';

import {
  formatMangaReaderAppearanceScopeResetConfirmation,
  shouldRestoreMangaPagePositionAfterAppearanceChange,
} from '@/app/router/mangaReaderAppearanceConfirmation';
import {
  findMangaDisplayPageIndexBySourcePage,
  getCurrentMangaPageIndex,
  getMangaDisplayPageSourceIndex,
  getMangaDisplayPageSourceOffset,
  getMangaInitialProgressRestoreKey,
  getMangaLayoutRestoreTarget,
  getMangaSourcePageProgress,
  getVisibleMangaDisplayPageIndex,
  scrollMangaPageIntoView,
  shouldRestoreMangaPageSourceAfterAppearanceChange,
} from '@/app/router/mangaReaderPagePosition';
import {anchoredSource, mangaDirectory, sourceOffset} from './readerDirectory';
import type {ReadingTarget} from '@shared/library/bookNavigation.js';
import {appRoutes} from '@/app/router/paths';
import type {BookRouteState} from '@/app/router/routeNavigation';
import type {LibraryBook, MangaReaderPayload} from '@/features/library/models/types';
import type {
  MangaReaderAppearanceSettingKey,
  MangaReaderAppearanceSettings,
} from '@/features/reader/config/mangaAppearanceSettings';
import {useMangaReaderAppearanceSettings} from '@/features/reader/hooks/useMangaReaderAppearanceSettings';
import {useMangaReaderInitialProgress} from '@/features/reader/hooks/useMangaReaderInitialProgress';
import {useMangaReaderResolvedPageLayout} from '@/features/reader/hooks/useMangaReaderResolvedPageLayout';
import {useMangaReaderViewModel} from '@/features/reader/hooks/useMangaReaderViewModel';
import {useReadingProgressSaveQueue} from '@/features/reader/hooks/useReadingProgressSaveQueue';
import type {ReaderAppearanceScope} from '@/features/reader/models/readerAppearanceSettings';
import {toInBookVolumeItems, toSeriesVolumeItems} from '@/features/reader/models/readerTocSections';
import {messages} from '@/i18n';

const progressSaveDelayMs = 800;

type MangaReaderVolumeRestoreTarget = 'first' | 'last';

interface MangaReaderRouteViewModelInput {
  backTo: string;
  book: LibraryBook | null;
  bookId: string;
  closeTo?: string | null;
  initialVolumeId?: string | null;
  initialIndex?: number;
  initialSide?: ReadingTarget['side'];
  navigate: NavigateFunction;
  onSelectSeriesBook?: (bookId: string) => void;
  restoreProgress?: boolean;
}

export function useMangaReaderRouteViewModel({
  backTo,
  book,
  bookId,
  closeTo = null,
  initialVolumeId,
  initialIndex,
  initialSide,
  navigate,
  onSelectSeriesBook,
  restoreProgress = false,
}: MangaReaderRouteViewModelInput) {
  const [currentPageIndex, setCurrentPageIndex] = useState(0);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isTocOpen, setIsTocOpen] = useState(false);
  const [pendingRestorePageIndex, setPendingRestorePageIndex] = useState<number | null>(null);
  const [pendingRestoreSourcePageIndex, setPendingRestoreSourcePageIndex] = useState<number | null>(null);
  const [pendingRestoreSourcePageOffset, setPendingRestoreSourcePageOffset] = useState(0);
  const [showReaderUI, setShowReaderUI] = useState(false);
  const currentPageIndexRef = useRef(0);
  const isReaderLoadingRef = useRef(false);
  const readerDataRef = useRef<MangaReaderPayload | null>(null);
  const readerInactivityTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const readerRef = useRef<HTMLDivElement>(null);
  const resolvedPageLayoutRef = useRef<string | null>(null);
  const anchorRef = useRef<ReadingTarget | null>(null);
  const restoredInitialProgressKeyRef = useRef<string | null>(null);
  const saveTimeoutRef = useRef<number | null>(null);
  const progressSaveQueue = useReadingProgressSaveQueue();
  const initialProgressRestore = useMangaReaderInitialProgress({
    bookId,
    enabled: book !== null,
    restoreProgress: restoreProgress && !initialVolumeId,
  });
  const refreshInitialProgress = initialProgressRestore.refresh;
  const mangaReaderAppearance = useMangaReaderAppearanceSettings(bookId, book?.shelfId ?? null, book !== null);
  const resolvedPageLayout = useMangaReaderResolvedPageLayout(
    mangaReaderAppearance.settings.pageLayoutMode,
    book !== null && mangaReaderAppearance.isReady,
  );
  const reader = useMangaReaderViewModel({
    bookId,
    doublePageIncludesCover: mangaReaderAppearance.settings.doublePageIncludesCover,
    enabled: book !== null && initialProgressRestore.isReady && mangaReaderAppearance.isReady,
    initialVolumeId: initialVolumeId ?? initialProgressRestore.target?.volumeId ?? null,
    pageLayout: resolvedPageLayout,
    pageTurnDirection: mangaReaderAppearance.settings.pageTurnDirection,
  });
  const isReaderPayloadPending = book !== null && !reader.isReaderDataCurrent && reader.readerError === null;
  const isReaderLoading =
    reader.isReaderLoading ||
    isReaderPayloadPending ||
    !mangaReaderAppearance.isReady ||
    !initialProgressRestore.isReady;
  const activeVolumeIndex = reader.readerData
    ? reader.readerData.volumes.findIndex((volume) => volume.id === reader.readerData?.selectedVolumeId)
    : -1;
  const previousVolumeId = activeVolumeIndex > 0 ? reader.readerData?.volumes[activeVolumeIndex - 1]?.id ?? null : null;
  const nextVolumeId = activeVolumeIndex >= 0 && reader.readerData && activeVolumeIndex < reader.readerData.volumes.length - 1
    ? reader.readerData.volumes[activeVolumeIndex + 1]?.id ?? null
    : null;
  const visiblePageIndex = getVisibleMangaDisplayPageIndex({
    currentPageIndex,
    isReaderDataCurrent: reader.isReaderDataCurrent,
    pendingRestoreSourcePageIndex,
    pendingRestoreSourcePageOffset,
    readerData: reader.readerData,
  });
  const sourcePage = reader.readerData ? anchoredSource(reader.readerData, visiblePageIndex, anchorRef.current) : 0;
  const directory = mangaDirectory(reader.readerData, sourcePage);
  const seriesVolumes = toSeriesVolumeItems(reader.readerData?.series, bookId, messages.book.volumeNumber);
  const hasSeriesVolumes = seriesVolumes.length > 1;
  const drawerVolumes = hasSeriesVolumes
    ? seriesVolumes
    : toInBookVolumeItems(
      reader.readerData?.volumes,
      reader.readerData?.selectedVolumeId,
      messages.book.volumeNumber,
      messages.book.pageCount,
    );
  const tocChapters = directory.hasChapters ? directory.chapterEntries : [];
  const nextVolumePages = nextVolumeId ? reader.preloadedVolumePayloads[nextVolumeId]?.pages ?? [] : [];
  const previousVolumePages = previousVolumeId ? reader.preloadedVolumePayloads[previousVolumeId]?.pages ?? [] : [];

  currentPageIndexRef.current = visiblePageIndex;
  isReaderLoadingRef.current = isReaderLoading;
  readerDataRef.current = reader.readerData;

  useEffect(() => {
    if (initialProgressRestore.hasLoadedProgress) {
      progressSaveQueue.setServerProgress(bookId, initialProgressRestore.progress);
    }
  }, [bookId, initialProgressRestore.hasLoadedProgress, initialProgressRestore.progress, progressSaveQueue]);

  useEffect(() => {
    clearScheduledProgressSave();
    setCurrentPageIndex(0);
    setIsSettingsOpen(false);
    setIsTocOpen(false);
    setPendingRestorePageIndex(null);
    setPendingRestoreSourcePageIndex(null);
    setPendingRestoreSourcePageOffset(0);
    anchorRef.current = null;
    restoredInitialProgressKeyRef.current = null;
    resolvedPageLayoutRef.current = null;
    setShowReaderUI(false);
  }, [bookId]);

  useEffect(() => {
    scheduleReaderUiHide();

    return () => {
      clearReaderUiHideTimer();
    };
  }, []);

  useEffect(() => {
    if (!mangaReaderAppearance.isReady) return;
    const target = initialVolumeId && initialIndex != null ? {
      volumeId: initialVolumeId, pageIndex: initialIndex,
      pageOffset: sourceOffset(initialSide, mangaReaderAppearance.settings.pageTurnDirection),
    } : initialProgressRestore.target;
    if (!target) return;
    const initialProgressKey = initialVolumeId ? initialVolumeId + ':' + initialIndex
      : getMangaInitialProgressRestoreKey(bookId, target);

    if (restoredInitialProgressKeyRef.current === initialProgressKey) {
      return;
    }

    restoredInitialProgressKeyRef.current = initialProgressKey;
    anchorRef.current = {chapterId: target.volumeId, index: target.pageIndex, side: initialSide};
    setPendingRestoreSourcePageIndex(target.pageIndex);
    setPendingRestoreSourcePageOffset(target.pageOffset);
  }, [bookId, initialProgressRestore.target, initialVolumeId, initialIndex, initialSide,
    mangaReaderAppearance.isReady, mangaReaderAppearance.settings.pageTurnDirection]);

  useEffect(() => {
    if (resolvedPageLayoutRef.current === null) {
      resolvedPageLayoutRef.current = resolvedPageLayout;
      return;
    }

    if (resolvedPageLayoutRef.current !== resolvedPageLayout) {
      rememberMangaSourcePage(mangaReaderAppearance.settings);
      resolvedPageLayoutRef.current = resolvedPageLayout;
    }
  }, [resolvedPageLayout, mangaReaderAppearance.settings]);

  useEffect(() => {
    if (!book || !reader.readerData || isReaderLoading || !reader.isReaderDataCurrent) {
      return;
    }

    if (pendingRestoreSourcePageIndex !== null) {
      const nextPageIndex = findMangaDisplayPageIndexBySourcePage(
        reader.readerData,
        pendingRestoreSourcePageIndex,
        pendingRestoreSourcePageOffset,
      );

      currentPageIndexRef.current = nextPageIndex;
      setCurrentPageIndex(nextPageIndex);
      setPendingRestorePageIndex(nextPageIndex);
      setPendingRestoreSourcePageIndex(null);
      setPendingRestoreSourcePageOffset(0);
      return;
    }

  }, [
    book,
    isReaderLoading,
    pendingRestoreSourcePageIndex,
    pendingRestoreSourcePageOffset,
    reader.isReaderDataCurrent,
    reader.readerData,
  ]);

  useEffect(() => {
    if (pendingRestorePageIndex === null || isReaderLoading) {
      return;
    }

    const timeoutId = window.setTimeout(() => {
      restorePagePosition(pendingRestorePageIndex);
    }, 600);

    return () => window.clearTimeout(timeoutId);
  }, [pendingRestorePageIndex, isReaderLoading]);

  useEffect(() => {
    if (!book) {
      return;
    }

    const flushOnVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        flushProgress();
        return;
      }

      clearScheduledProgressSave();
      void refreshInitialProgress();
    };

    document.addEventListener('visibilitychange', flushOnVisibilityChange);

    return () => {
      document.removeEventListener('visibilitychange', flushOnVisibilityChange);
      flushProgress();
      clearScheduledProgressSave();
    };
  }, [book, bookId, refreshInitialProgress]);

  const closeReader = () => {
    if (!book) {
      return;
    }

    void flushProgress();

    if (closeTo) {
      void navigate(closeTo);
      return;
    }

    void navigate(appRoutes.book(book.id), {state: {backTo} satisfies BookRouteState});
  };

  const resetReaderUiHideTimer = () => {
    clearReaderUiHideTimer();
    scheduleReaderUiHide();
  };

  const hideReaderUI = () => {
    clearReaderUiHideTimer();
    setShowReaderUI(false);
  };

  const handleReaderScroll = (event: UIEvent<HTMLDivElement>) => {
    resetReaderUiHideTimer();
    const nextPageIndex = getCurrentMangaPageIndex(event.currentTarget, currentPageIndexRef.current);

    if (nextPageIndex !== currentPageIndexRef.current) {
      anchorRef.current = null;
      currentPageIndexRef.current = nextPageIndex;
      setCurrentPageIndex(nextPageIndex);
    }

    scheduleProgressSave();
  };

  function selectVolume(volumeId: string, restoreTarget: MangaReaderVolumeRestoreTarget = 'first') {
    if (volumeId === readerDataRef.current?.selectedVolumeId) {
      setIsTocOpen(false);
      setPendingRestoreSourcePageIndex(null);
      setPendingRestoreSourcePageOffset(0);
      restorePagePosition(0);
      return;
    }

    flushProgress();
    anchorRef.current = null;
    const restorePageIndex = getVolumeRestorePageIndex(volumeId, restoreTarget);

    setIsTocOpen(false);
    setPendingRestorePageIndex(restorePageIndex);
    setPendingRestoreSourcePageOffset(0);
    setCurrentPageIndex(restorePageIndex);
    hideReaderUI();
    reader.goToVolume(volumeId);
  }

  function handlePageImageLoad(pageIndex: number) {
    if (pendingRestorePageIndex === pageIndex) {
      restorePagePosition(pageIndex);
    }
  }

  function goToAdjacentVolume(volumeId: string | null, restoreTarget: MangaReaderVolumeRestoreTarget) {
    if (!volumeId) {
      return;
    }

    selectVolume(volumeId, restoreTarget);
  }

  function goToPage(pageIndex: number) {
    const readerData = readerDataRef.current;

    if (!readerData) {
      return;
    }

    const nextPageIndex = Math.min(Math.max(pageIndex, 0), Math.max(readerData.pages.length - 1, 0));

    if (nextPageIndex !== currentPageIndexRef.current) anchorRef.current = null;
    setPendingRestoreSourcePageIndex(null);
    setPendingRestoreSourcePageOffset(0);
    restorePagePosition(nextPageIndex);
    resetReaderUiHideTimer();
    scheduleProgressSave();
  }

  function updateMangaReaderAppearanceSetting<K extends MangaReaderAppearanceSettingKey>(
    key: K,
    value: MangaReaderAppearanceSettings[K],
  ) {
    prepareAppearanceChangeRestore(mangaReaderAppearance.getNextEffectiveSettings(key, value));
    mangaReaderAppearance.updateSetting(key, value);
  }

  function resetMangaReaderAppearanceSettings() {
    prepareAppearanceChangeRestore(mangaReaderAppearance.getNextEffectiveSettingsAfterReset());
    mangaReaderAppearance.resetSettings();
  }

  function updateMangaReaderAppearanceScope(nextScope: ReaderAppearanceScope) {
    const resetSummary = mangaReaderAppearance.getScopeResetSummary(nextScope);

    if (resetSummary && !globalThis.confirm(formatMangaReaderAppearanceScopeResetConfirmation(resetSummary))) {
      return;
    }

    prepareAppearanceChangeRestore(mangaReaderAppearance.getNextEffectiveSettingsAfterScopeChange(nextScope));
    mangaReaderAppearance.updateScope(nextScope);
  }

  function prepareAppearanceChangeRestore(nextSettings: MangaReaderAppearanceSettings) {
    if (shouldRestoreMangaPageSourceAfterAppearanceChange(mangaReaderAppearance.settings, nextSettings)) {
      rememberMangaSourcePage(nextSettings);
    } else if (shouldRestoreMangaPagePositionAfterAppearanceChange(mangaReaderAppearance.settings, nextSettings)) {
      setPendingRestorePageIndex(currentPageIndexRef.current);
    }
  }

  function scheduleProgressSave() {
    clearScheduledProgressSave();
    saveTimeoutRef.current = window.setTimeout(() => {
      saveTimeoutRef.current = null;
      saveProgress();
    }, progressSaveDelayMs);
  }

  function flushProgress() {
    clearScheduledProgressSave();
    saveProgress();
  }

  function saveProgress(terminal = false) {
    if (isReaderLoadingRef.current) {
      return;
    }

    const readerData = readerDataRef.current;

    if (!readerData) {
      return;
    }

    const volumeIndex = readerData.volumes.findIndex((volume) => volume.id === readerData.selectedVolumeId);

    if (volumeIndex < 0) {
      return;
    }

    const lastPageIndex = Math.max(readerData.pages.length - 1, 0);
    const pageIndex = terminal
      ? lastPageIndex
      : Math.min(currentPageIndexRef.current, lastPageIndex);
    const sourcePageOffset = getMangaDisplayPageSourceOffset(readerData, pageIndex);
    const sourcePageIndex = terminal
      ? getMangaDisplayPageSourceIndex(readerData, pageIndex)
      : anchoredSource(readerData, pageIndex, anchorRef.current);
    const chapterProgress = terminal ? 1 : getMangaSourcePageProgress(readerData, pageIndex);

    const request = {
      bookId,
      progress: {
        bookProgress: readerData.volumes.length > 0
          ? (volumeIndex + chapterProgress) / readerData.volumes.length
          : chapterProgress,
        chapterId: readerData.selectedVolumeId,
        chapterProgress,
        chapterTitle: readerData.selectedVolumeTitle,
        contentRevision: readerData.contentRevision,
        paragraphIndex: sourcePageIndex,
        paragraphOffsetPx: sourcePageOffset,
      },
    };
    if (terminal) return progressSaveQueue.finish(request);
    progressSaveQueue.enqueue(request);
  }

  function restorePagePosition(pageIndex: number) {
    const readerData = readerDataRef.current;
    const nextPageIndex = readerData
      ? Math.min(Math.max(pageIndex, 0), Math.max(readerData.pages.length - 1, 0))
      : pageIndex;

    currentPageIndexRef.current = nextPageIndex;
    setCurrentPageIndex(nextPageIndex);
    setPendingRestorePageIndex(null);

    if (mangaReaderAppearance.settings.readingMode === 'pageTurn') {
      return;
    }

    const readerElement = readerRef.current;

    if (!readerElement) {
      return;
    }

    scrollMangaPageIntoView(readerElement, nextPageIndex);
  }

  function getVolumeRestorePageIndex(volumeId: string, restoreTarget: MangaReaderVolumeRestoreTarget) {
    if (restoreTarget === 'first') {
      return 0;
    }

    // Only the loaded layout knows the last display page after spreads are split or paired.
    const pageCount = reader.preloadedVolumePayloads[volumeId]?.pages.length;

    return pageCount !== undefined ? Math.max(pageCount - 1, 0) : Number.MAX_SAFE_INTEGER;
  }

  function rememberMangaSourcePage(nextSettings: MangaReaderAppearanceSettings) {
    const target = getMangaLayoutRestoreTarget(readerDataRef.current, currentPageIndexRef.current);
    if (target) {
      setPendingRestoreSourcePageIndex(anchoredSource(readerDataRef.current, currentPageIndexRef.current, anchorRef.current));
      const side = anchorRef.current?.side;
      setPendingRestoreSourcePageOffset(side ? sourceOffset(side, nextSettings.pageTurnDirection) : target.pageOffset);
    }
  }

  function clearReaderUiHideTimer() {
    if (readerInactivityTimeoutRef.current) {
      clearTimeout(readerInactivityTimeoutRef.current);
      readerInactivityTimeoutRef.current = null;
    }
  }

  function scheduleReaderUiHide() {
    readerInactivityTimeoutRef.current = setTimeout(() => {
      setShowReaderUI(false);
    }, 2000);
  }

  function clearScheduledProgressSave() {
    if (saveTimeoutRef.current !== null) {
      window.clearTimeout(saveTimeoutRef.current);
      saveTimeoutRef.current = null;
    }
  }

  function toggleReaderUI() {
    setShowReaderUI((current) => {
      current ? clearReaderUiHideTimer() : resetReaderUiHideTimer();
      return !current;
    });
  }

  return {
    book,
    flushProgress,
    continuation: book && reader.readerData && !isReaderLoading && !reader.readerError &&
      activeVolumeIndex >= 0 && (previousVolumeId === null || nextVolumeId === null) ? {
        atEnd: nextVolumeId === null,
        atStart: previousVolumeId === null,
        revision: reader.readerData.contentRevision,
        canPreload: reader.readerCacheSettings.mangaPreloadAheadPageCount !== 0,
        flushProgress: () => flushProgress(),
        finishBook: () => {
          clearScheduledProgressSave();
          return saveProgress(true);
        },
      } : null,
    mangaReaderOverlayProps: {
      activeBook: book,
      chapters: tocChapters,
      currentPageIndex: visiblePageIndex,
      error: reader.readerError,
      hasToc: directory.hasChapters,
      isLoading: isReaderLoading,
      isNextVolumeAvailable: nextVolumeId !== null,
      isOpen: true,
      isPreviousVolumeAvailable: previousVolumeId !== null,
      isSettingsOpen,
      isTocOpen,
      onCloseReader: closeReader,
      onCloseSettings: () => setIsSettingsOpen(false),
      onCloseToc: () => setIsTocOpen(false),
      nextVolumePages,
      onNextVolume: () => goToAdjacentVolume(nextVolumeId, 'first'),
      onOpenSettings: () => setIsSettingsOpen(true),
      onOpenToc: () => setIsTocOpen(true),
      onPageImageLoad: handlePageImageLoad,
      onPreviousVolume: () => goToAdjacentVolume(previousVolumeId, 'last'),
      onReaderActivity: resetReaderUiHideTimer,
      onReaderScroll: handleReaderScroll,
      onResetMangaReaderAppearanceSettings: resetMangaReaderAppearanceSettings,
      onRetry: reader.retryReader,
      onSelectChapter: (id: string) => {
        const target = directory.targets.get(id);
        if (!target) return;
        if (target.chapterId !== readerDataRef.current?.selectedVolumeId) selectVolume(target.chapterId);
        anchorRef.current = target;
        setIsTocOpen(false);
        setPendingRestoreSourcePageIndex(target.index);
        setPendingRestoreSourcePageOffset(sourceOffset(target.side, mangaReaderAppearance.settings.pageTurnDirection));
      },
      onSelectVolume: (id: string) => {
        if (hasSeriesVolumes) {
          setIsTocOpen(false);
          onSelectSeriesBook?.(id);
          return;
        }
        selectVolume(id);
      },
      onSelectPage: goToPage,
      onShowReaderUI: toggleReaderUI,
      onUpdateMangaReaderAppearanceScope: updateMangaReaderAppearanceScope,
      onUpdateMangaReaderAppearanceSetting: updateMangaReaderAppearanceSetting,
      readerAppearanceEditorSettings: mangaReaderAppearance.editorSettings,
      readerAppearanceScope: mangaReaderAppearance.scope,
      readerAppearanceSettings: mangaReaderAppearance.settings,
      resolvedPageLayout,
      readerCacheSettings: reader.readerCacheSettings,
      readerData: reader.readerData,
      readerRef,
      previousVolumePages,
      showReaderUI,
      volumes: drawerVolumes,
    },
  };
}
