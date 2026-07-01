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
  scrollMangaPageIntoView,
  shouldRestoreMangaPageSourceAfterAppearanceChange,
} from '@/app/router/mangaReaderPagePosition';
import {appRoutes} from '@/app/router/paths';
import type {BookRouteState} from '@/app/router/routeNavigation';
import type {LibraryBook, MangaReaderPayload, TocChapter} from '@/features/library/models/types';
import type {
  MangaReaderAppearanceSettingKey,
  MangaReaderAppearanceSettings,
} from '@/features/reader/config/mangaAppearanceSettings';
import {
  useMangaReaderAppearanceSettings,
} from '@/features/reader/hooks/useMangaReaderAppearanceSettings';
import {useMangaReaderInitialProgress} from '@/features/reader/hooks/useMangaReaderInitialProgress';
import {useMangaReaderResolvedPageLayout} from '@/features/reader/hooks/useMangaReaderResolvedPageLayout';
import {useMangaReaderViewModel} from '@/features/reader/hooks/useMangaReaderViewModel';
import type {ReaderAppearanceScope} from '@/features/reader/models/readerAppearanceSettings';
import {libraryGateway} from '@/services/library/libraryGateway';

const progressSaveDelayMs = 800;

interface MangaReaderRouteViewModelInput {
  backTo: string;
  book: LibraryBook | null;
  bookId: string;
  closeTo?: string | null;
  initialVolumeId?: string | null;
  navigate: NavigateFunction;
  restoreProgress?: boolean;
}

export function useMangaReaderRouteViewModel({
  backTo,
  book,
  bookId,
  closeTo = null,
  initialVolumeId,
  navigate,
  restoreProgress = false,
}: MangaReaderRouteViewModelInput) {
  const [currentPageIndex, setCurrentPageIndex] = useState(0);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isTocOpen, setIsTocOpen] = useState(false);
  const [pendingRestorePageIndex, setPendingRestorePageIndex] = useState<number | null>(null);
  const [pendingRestoreSourcePageIndex, setPendingRestoreSourcePageIndex] = useState<number | null>(null);
  const [showReaderUI, setShowReaderUI] = useState(false);
  const currentPageIndexRef = useRef(0);
  const isReaderLoadingRef = useRef(false);
  const readerDataRef = useRef<MangaReaderPayload | null>(null);
  const readerInactivityTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const readerRef = useRef<HTMLDivElement>(null);
  const resolvedPageLayoutRef = useRef<string | null>(null);
  const saveTimeoutRef = useRef<number | null>(null);
  const initialProgressRestore = useMangaReaderInitialProgress({
    bookId,
    enabled: book !== null,
    restoreProgress: restoreProgress && !initialVolumeId,
  });
  const mangaReaderAppearance = useMangaReaderAppearanceSettings(bookId, book?.shelfId ?? null, book !== null);
  const resolvedPageLayout = useMangaReaderResolvedPageLayout(
    mangaReaderAppearance.settings.pageLayoutMode,
    book !== null && mangaReaderAppearance.isReady,
  );
  const reader = useMangaReaderViewModel({
    bookId,
    enabled: book !== null && initialProgressRestore.isReady && mangaReaderAppearance.isReady,
    initialVolumeId: initialVolumeId ?? initialProgressRestore.target?.volumeId ?? null,
    pageLayout: resolvedPageLayout,
    pageTurnDirection: mangaReaderAppearance.settings.pageTurnDirection,
  });
  const isReaderPayloadPending = book !== null && reader.readerData === null && reader.readerError === null;
  const isReaderLoading =
    reader.isReaderLoading ||
    isReaderPayloadPending ||
    !reader.isReaderCacheSettingsReady ||
    !mangaReaderAppearance.isReady ||
    !initialProgressRestore.isReady;
  const activeVolumeIndex = reader.readerData
    ? reader.readerData.volumes.findIndex((volume) => volume.id === reader.readerData?.selectedVolumeId)
    : -1;
  const previousVolumeId = activeVolumeIndex > 0 ? reader.readerData?.volumes[activeVolumeIndex - 1]?.id ?? null : null;
  const nextVolumeId = activeVolumeIndex >= 0 && reader.readerData && activeVolumeIndex < reader.readerData.volumes.length - 1
    ? reader.readerData.volumes[activeVolumeIndex + 1]?.id ?? null
    : null;
  const volumes: TocChapter[] = reader.readerData?.volumes.map((volume) => ({
    id: volume.id,
    isActive: volume.id === reader.readerData?.selectedVolumeId,
    pageCount: volume.pageCount,
    title: volume.title,
  })) ?? [];

  currentPageIndexRef.current = currentPageIndex;
  isReaderLoadingRef.current = isReaderLoading;
  readerDataRef.current = reader.readerData;

  useEffect(() => {
    clearScheduledProgressSave();
    setCurrentPageIndex(0);
    setIsSettingsOpen(false);
    setIsTocOpen(false);
    setPendingRestorePageIndex(null);
    setPendingRestoreSourcePageIndex(null);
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
    if (!initialProgressRestore.target) {
      return;
    }

    setPendingRestoreSourcePageIndex(initialProgressRestore.target.pageIndex);
  }, [initialProgressRestore.target]);

  useEffect(() => {
    if (resolvedPageLayoutRef.current === null) {
      resolvedPageLayoutRef.current = resolvedPageLayout;
      return;
    }

    if (resolvedPageLayoutRef.current !== resolvedPageLayout) {
      setPendingRestoreSourcePageIndex(getCurrentMangaSourcePageIndex());
      resolvedPageLayoutRef.current = resolvedPageLayout;
    }
  }, [resolvedPageLayout]);

  useEffect(() => {
    if (!book || !reader.readerData || isReaderLoading) {
      return;
    }

    if (pendingRestoreSourcePageIndex !== null) {
      setPendingRestorePageIndex(findMangaDisplayPageIndexBySourcePage(
        reader.readerData,
        pendingRestoreSourcePageIndex,
      ));
      setPendingRestoreSourcePageIndex(null);
      return;
    }

    if (!restoreProgress || initialVolumeId || !initialProgressRestore.target) {
      return;
    }

    if (initialProgressRestore.target.volumeId !== reader.readerData.selectedVolumeId) {
      return;
    }

    setPendingRestorePageIndex(findMangaDisplayPageIndexBySourcePage(
      reader.readerData,
      initialProgressRestore.target.pageIndex,
    ));
  }, [
    book,
    initialProgressRestore.target,
    initialVolumeId,
    isReaderLoading,
    pendingRestoreSourcePageIndex,
    reader.readerData,
    restoreProgress,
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
      }
    };

    document.addEventListener('visibilitychange', flushOnVisibilityChange);

    return () => {
      document.removeEventListener('visibilitychange', flushOnVisibilityChange);
      flushProgress();
      clearScheduledProgressSave();
    };
  }, [book, bookId]);

  const closeReader = () => {
    if (!book) {
      return;
    }

    flushProgress();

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
      currentPageIndexRef.current = nextPageIndex;
      setCurrentPageIndex(nextPageIndex);
    }

    scheduleProgressSave();
  };

  function selectVolume(volumeId: string) {
    if (volumeId === readerDataRef.current?.selectedVolumeId) {
      setIsTocOpen(false);
      restorePagePosition(0);
      return;
    }

    flushProgress();
    setIsTocOpen(false);
    setPendingRestorePageIndex(0);
    setCurrentPageIndex(0);
    hideReaderUI();
    reader.goToVolume(volumeId);
  }

  function handlePageImageLoad(pageIndex: number) {
    if (pendingRestorePageIndex === pageIndex) {
      restorePagePosition(pageIndex);
    }
  }

  function goToAdjacentVolume(volumeId: string | null) {
    if (!volumeId) {
      return;
    }

    selectVolume(volumeId);
  }

  function goToPage(pageIndex: number) {
    const readerData = readerDataRef.current;

    if (!readerData) {
      return;
    }

    const nextPageIndex = Math.min(Math.max(pageIndex, 0), Math.max(readerData.pages.length - 1, 0));

    restorePagePosition(nextPageIndex);
    resetReaderUiHideTimer();
    scheduleProgressSave();
  }

  function updateMangaReaderAppearanceSetting<K extends MangaReaderAppearanceSettingKey>(
    key: K,
    value: MangaReaderAppearanceSettings[K],
  ) {
    const nextSettings = mangaReaderAppearance.getNextEffectiveSettings(key, value);

    if (shouldRestoreMangaPageSourceAfterAppearanceChange(mangaReaderAppearance.settings, nextSettings)) {
      setPendingRestoreSourcePageIndex(getCurrentMangaSourcePageIndex());
    } else if (shouldRestoreMangaPagePositionAfterAppearanceChange(mangaReaderAppearance.settings, nextSettings)) {
      setPendingRestorePageIndex(currentPageIndexRef.current);
    }

    mangaReaderAppearance.updateSetting(key, value);
  }

  function resetMangaReaderAppearanceSettings() {
    const nextSettings = mangaReaderAppearance.getNextEffectiveSettingsAfterReset();

    if (shouldRestoreMangaPageSourceAfterAppearanceChange(mangaReaderAppearance.settings, nextSettings)) {
      setPendingRestoreSourcePageIndex(getCurrentMangaSourcePageIndex());
    } else if (shouldRestoreMangaPagePositionAfterAppearanceChange(mangaReaderAppearance.settings, nextSettings)) {
      setPendingRestorePageIndex(currentPageIndexRef.current);
    }

    mangaReaderAppearance.resetSettings();
  }

  function updateMangaReaderAppearanceScope(nextScope: ReaderAppearanceScope) {
    const resetSummary = mangaReaderAppearance.getScopeResetSummary(nextScope);

    if (resetSummary && !globalThis.confirm(formatMangaReaderAppearanceScopeResetConfirmation(resetSummary))) {
      return;
    }

    const nextSettings = mangaReaderAppearance.getNextEffectiveSettingsAfterScopeChange(nextScope);

    if (shouldRestoreMangaPageSourceAfterAppearanceChange(mangaReaderAppearance.settings, nextSettings)) {
      setPendingRestoreSourcePageIndex(getCurrentMangaSourcePageIndex());
    } else if (shouldRestoreMangaPagePositionAfterAppearanceChange(mangaReaderAppearance.settings, nextSettings)) {
      setPendingRestorePageIndex(currentPageIndexRef.current);
    }

    mangaReaderAppearance.updateScope(nextScope);
  }

  function scheduleProgressSave() {
    clearScheduledProgressSave();
    saveTimeoutRef.current = window.setTimeout(() => {
      saveTimeoutRef.current = null;
      void saveProgress();
    }, progressSaveDelayMs);
  }

  function flushProgress() {
    clearScheduledProgressSave();
    void saveProgress();
  }

  async function saveProgress() {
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

    const pageIndex = Math.min(currentPageIndexRef.current, Math.max(readerData.pages.length - 1, 0));
    const sourcePageIndex = readerData.pages[pageIndex]?.sourcePageIndexes[0] ?? pageIndex;
    const chapterProgress = readerData.pages.length > 1
      ? pageIndex / (readerData.pages.length - 1)
      : 0;

    try {
      await libraryGateway.updateReadingProgress(bookId, {
        bookProgress: readerData.volumes.length > 0
          ? (volumeIndex + chapterProgress) / readerData.volumes.length
          : chapterProgress,
        chapterId: readerData.selectedVolumeId,
        chapterProgress,
        chapterTitle: readerData.selectedVolumeTitle,
        paragraphIndex: sourcePageIndex,
        paragraphOffsetPx: 0,
      });
    } catch {
      // Saving progress should not interrupt reading.
    }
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

  function getCurrentMangaSourcePageIndex() {
    return getMangaDisplayPageSourceIndex(readerDataRef.current, currentPageIndexRef.current);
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

  return {
    book,
    mangaReaderOverlayProps: {
      activeBook: book,
      currentPageIndex,
      error: reader.readerError,
      isLoading: isReaderLoading,
      isNextVolumeAvailable: nextVolumeId !== null,
      isOpen: true,
      isPreviousVolumeAvailable: previousVolumeId !== null,
      isSettingsOpen,
      isTocOpen,
      onCloseReader: closeReader,
      onCloseSettings: () => setIsSettingsOpen(false),
      onCloseToc: () => setIsTocOpen(false),
      onNextVolume: () => goToAdjacentVolume(nextVolumeId),
      onOpenSettings: () => setIsSettingsOpen(true),
      onOpenToc: () => setIsTocOpen(true),
      onPageImageLoad: handlePageImageLoad,
      onPreviousVolume: () => goToAdjacentVolume(previousVolumeId),
      onReaderActivity: resetReaderUiHideTimer,
      onReaderScroll: handleReaderScroll,
      onResetMangaReaderAppearanceSettings: resetMangaReaderAppearanceSettings,
      onRetry: reader.retryReader,
      onSelectVolume: selectVolume,
      onSelectPage: goToPage,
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
      onUpdateMangaReaderAppearanceScope: updateMangaReaderAppearanceScope,
      onUpdateMangaReaderAppearanceSetting: updateMangaReaderAppearanceSetting,
      readerAppearanceEditorSettings: mangaReaderAppearance.editorSettings,
      readerAppearanceScope: mangaReaderAppearance.scope,
      readerAppearanceSettings: mangaReaderAppearance.settings,
      readerCacheSettings: reader.readerCacheSettings,
      readerData: reader.readerData,
      readerRef,
      showReaderUI,
      volumes,
    },
  };
}
