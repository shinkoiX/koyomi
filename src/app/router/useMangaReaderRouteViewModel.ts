import {useEffect, useRef, useState, type UIEvent} from 'react';

import type {NavigateFunction} from 'react-router-dom';

import {appRoutes} from '@/app/router/paths';
import type {BookRouteState} from '@/app/router/routeNavigation';
import type {LibraryBook, MangaReaderPayload, TocChapter} from '@/features/library/models/types';
import {useMangaReaderViewModel} from '@/features/reader/hooks/useMangaReaderViewModel';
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
  const [isTocOpen, setIsTocOpen] = useState(false);
  const [pendingRestorePageIndex, setPendingRestorePageIndex] = useState<number | null>(null);
  const [showReaderUI, setShowReaderUI] = useState(false);
  const currentPageIndexRef = useRef(0);
  const isReaderLoadingRef = useRef(false);
  const readerDataRef = useRef<MangaReaderPayload | null>(null);
  const readerInactivityTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const readerRef = useRef<HTMLDivElement>(null);
  const saveTimeoutRef = useRef<number | null>(null);
  const reader = useMangaReaderViewModel({
    bookId,
    enabled: book !== null,
    initialVolumeId,
  });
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
  isReaderLoadingRef.current = reader.isReaderLoading;
  readerDataRef.current = reader.readerData;

  useEffect(() => {
    clearScheduledProgressSave();
    setCurrentPageIndex(0);
    setIsTocOpen(false);
    setPendingRestorePageIndex(null);
    setShowReaderUI(false);
  }, [bookId]);

  useEffect(() => {
    scheduleReaderUiHide();

    return () => {
      clearReaderUiHideTimer();
    };
  }, []);

  useEffect(() => {
    if (!book || !reader.readerData || reader.isReaderLoading) {
      return;
    }

    let isCancelled = false;

    async function loadRestorePage() {
      if (!restoreProgress || initialVolumeId) {
        setPendingRestorePageIndex(0);
        return;
      }

      try {
        const progress = await libraryGateway.getReadingProgress(bookId);

        if (isCancelled) {
          return;
        }

        const selectedVolumeId = reader.readerData?.selectedVolumeId;
        const pageCount = reader.readerData?.pages.length ?? 0;
        const pageIndex = progress?.chapterId === selectedVolumeId
          ? Math.min(progress.paragraphIndex, Math.max(pageCount - 1, 0))
          : 0;

        setPendingRestorePageIndex(pageIndex);
      } catch {
        if (!isCancelled) {
          setPendingRestorePageIndex(0);
        }
      }
    }

    void loadRestorePage();

    return () => {
      isCancelled = true;
    };
  }, [
    book,
    bookId,
    initialVolumeId,
    reader.isReaderLoading,
    reader.readerData?.selectedVolumeId,
    restoreProgress,
  ]);

  useEffect(() => {
    if (pendingRestorePageIndex === null || reader.isReaderLoading) {
      return;
    }

    const timeoutId = window.setTimeout(() => {
      restorePagePosition(pendingRestorePageIndex);
    }, 600);

    return () => window.clearTimeout(timeoutId);
  }, [pendingRestorePageIndex, reader.isReaderLoading]);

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
        paragraphIndex: pageIndex,
        paragraphOffsetPx: 0,
      });
    } catch {
      // Saving progress should not interrupt reading.
    }
  }

  function restorePagePosition(pageIndex: number) {
    const readerElement = readerRef.current;

    if (!readerElement) {
      return;
    }

    scrollMangaPageIntoView(readerElement, pageIndex);
    currentPageIndexRef.current = pageIndex;
    setCurrentPageIndex(pageIndex);
    setPendingRestorePageIndex(null);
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
      isLoading: reader.isReaderLoading,
      isNextVolumeAvailable: nextVolumeId !== null,
      isOpen: true,
      isPreviousVolumeAvailable: previousVolumeId !== null,
      isTocOpen,
      onCloseReader: closeReader,
      onCloseToc: () => setIsTocOpen(false),
      onNextVolume: () => goToAdjacentVolume(nextVolumeId),
      onOpenToc: () => setIsTocOpen(true),
      onPageImageLoad: handlePageImageLoad,
      onPreviousVolume: () => goToAdjacentVolume(previousVolumeId),
      onReaderActivity: resetReaderUiHideTimer,
      onReaderScroll: handleReaderScroll,
      onRetry: reader.retryReader,
      onSelectVolume: selectVolume,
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
      readerData: reader.readerData,
      readerRef,
      showReaderUI,
      volumes,
    },
  };
}

function getCurrentMangaPageIndex(readerElement: HTMLDivElement, fallbackPageIndex: number) {
  const pageElements = Array.from(readerElement.querySelectorAll<HTMLElement>('[data-manga-page-index]'));

  if (pageElements.length === 0) {
    return fallbackPageIndex;
  }

  const readerRect = readerElement.getBoundingClientRect();
  const anchorY = readerRect.top + readerRect.height * 0.35;
  let currentPageIndex = 0;

  for (const pageElement of pageElements) {
    if (pageElement.getBoundingClientRect().top > anchorY) {
      break;
    }

    const pageIndex = Number(pageElement.dataset.mangaPageIndex);

    if (Number.isInteger(pageIndex) && pageIndex >= 0) {
      currentPageIndex = pageIndex;
    }
  }

  return currentPageIndex;
}

function scrollMangaPageIntoView(readerElement: HTMLDivElement, pageIndex: number) {
  const targetElement = readerElement.querySelector<HTMLElement>(`[data-manga-page-index="${pageIndex}"]`);

  if (!targetElement) {
    readerElement.scrollTo({top: 0});
    return;
  }

  readerElement.scrollTo({
    top: readerElement.scrollTop + targetElement.getBoundingClientRect().top - readerElement.getBoundingClientRect().top,
  });
}
