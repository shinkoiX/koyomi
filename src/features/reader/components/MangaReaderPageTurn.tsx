import {useState} from 'react';

import type {MangaReaderPage} from '@/features/library/models/types';
import type {MangaReaderAppearanceSettings} from '@/features/reader/config/mangaAppearanceSettings';
import {
  getMangaReaderPageTurnSlideFlow,
  isMangaReaderPageTurnSliderReversed,
} from '@/features/reader/models/mangaPageTurnDirection';
import {getMangaReaderPageStackStyle} from '@/features/reader/models/mangaReaderAppearanceSettings';
import {messages} from '@/i18n';

import {
  getReaderPageTurnPointerZone,
  isReaderPageTurnControlTarget,
  pageTurnNextCursor,
  pageTurnPreviousCursor,
  resetReaderPageTurnHoverCursor,
} from './readerPageTurnPointer';
import {ReaderPageProgress} from './ReaderPageProgress';
import {useReaderChapterTurn} from './useReaderChapterTurn';
import {
  getReaderPageSurfaceOffset,
  useReaderPageSlide,
} from './useReaderPageSlide';
import {
  type MangaReaderPageImageLoadState,
  useMangaReaderPageImageLoader,
} from './useMangaReaderPageImageLoader';
import {useMangaReaderPageTurnInteraction} from './useMangaReaderPageTurnInteraction';

interface MangaReaderPageTurnProps {
  currentPageIndex: number;
  isNextVolumeAvailable: boolean;
  isPreviousVolumeAvailable: boolean;
  onNextVolume: () => void;
  onPageImageLoad: (pageIndex: number) => void;
  onPreviousVolume: () => void;
  onReaderActivity: () => void;
  onSelectPage: (pageIndex: number) => void;
  onShowReaderUI: () => void;
  pages: MangaReaderPage[];
  readerAppearanceSettings: MangaReaderAppearanceSettings;
  selectedVolumeTitle: string;
  showReaderUI: boolean;
}

export function MangaReaderPageTurn({
  currentPageIndex,
  isNextVolumeAvailable,
  isPreviousVolumeAvailable,
  onNextVolume,
  onPageImageLoad,
  onPreviousVolume,
  onReaderActivity,
  onSelectPage,
  onShowReaderUI,
  pages,
  readerAppearanceSettings,
  selectedVolumeTitle,
  showReaderUI,
}: MangaReaderPageTurnProps) {
  const [frameElement, setFrameElement] = useState<HTMLDivElement | null>(null);
  const turnFlow = getMangaReaderPageTurnSlideFlow(readerAppearanceSettings.pageTurnDirection);
  const currentPage = clampMangaReaderPageIndex(currentPageIndex, pages.length);
  const {
    clearSettleTimeout,
    createDraggingSlide,
    settleSlide,
    slideState,
    slideStateRef,
    turnToPage,
    updateSlideState,
  } = useReaderPageSlide({
    commitPage,
    flow: turnFlow,
  });
  const {isChapterTurnActive, turnToAdjacentChapter} = useReaderChapterTurn(frameElement, turnFlow);
  const activePage = slideState?.basePage ?? currentPage;
  const isPagePending = pages.length === 0 || activePage >= pages.length;
  const {getPageImageLoadState} = useMangaReaderPageImageLoader({
    activePageIndexes: slideState ? [activePage, slideState.targetPage] : [activePage],
    pages,
  });
  const {
    handleClick,
    handlePointerCancel,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
    handleWheel,
  } = useMangaReaderPageTurnInteraction({
    clearSettleTimeout,
    commitPage,
    createDraggingSlide,
    currentPage,
    goToNextPage,
    goToPreviousPage,
    isChapterTurnActive,
    isPagePending,
    onReaderActivity,
    onShowReaderUI,
    pageCount: pages.length,
    settleSlide,
    slideStateRef,
    turnFlow,
    updateSlideState,
  });

  function commitPage(pageIndex: number) {
    if (pages.length === 0) {
      return false;
    }

    onSelectPage(clampMangaReaderPageIndex(pageIndex, pages.length));
    return true;
  }

  function goToNextPage() {
    if (isPagePending || isChapterTurnActive()) {
      return;
    }

    if (currentPage < pages.length - 1) {
      turnToPage(currentPage + 1, currentPage, 1);
      return;
    }

    if (isNextVolumeAvailable) {
      turnToAdjacentChapter('next', onNextVolume);
    }
  }

  function goToPreviousPage() {
    if (isPagePending || isChapterTurnActive()) {
      return;
    }

    if (currentPage > 0) {
      turnToPage(currentPage - 1, currentPage, -1);
      return;
    }

    if (isPreviousVolumeAvailable) {
      turnToAdjacentChapter('previous', onPreviousVolume);
    }
  }

  function goToRequestedPage(pageIndex: number) {
    const nextPage = clampMangaReaderPageIndex(pageIndex, pages.length);
    turnToPage(nextPage, currentPage, nextPage > currentPage ? 1 : -1);
  }

  return (
    <div
      ref={setFrameElement}
      className="reader-content-container reader-manga-page-turn relative h-[100dvh] min-h-[100dvh] w-[100dvw] overflow-hidden"
      onClick={handleClick}
      onMouseLeave={resetReaderPageTurnHoverCursor}
      onMouseMove={(event) => {
        const targetElement = document.elementFromPoint(event.clientX, event.clientY);

        if (isReaderPageTurnControlTarget(targetElement)) {
          resetReaderPageTurnHoverCursor(event);
          return;
        }

        const pointerZone = getReaderPageTurnPointerZone(event.clientX);

        if (pointerZone === 'center') {
          resetReaderPageTurnHoverCursor(event);
          return;
        }

        event.currentTarget.style.cursor = pointerZone === 'right'
          ? pageTurnNextCursor
          : pageTurnPreviousCursor;
      }}
      onPointerCancel={handlePointerCancel}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onWheel={handleWheel}
      style={{touchAction: 'pan-y pinch-zoom'}}
    >
      {isPagePending ? (
        <div className="flex h-full w-full items-center justify-center px-6 text-sm text-fg-secondary">
          {messages.reader.loading}
        </div>
      ) : (
        <div
          className="reader-page-track absolute inset-0"
          style={{
            transform: slideState ? `translate3d(${slideState.offsetPx}px, 0, 0)` : undefined,
            transition: slideState?.phase === 'settling' ? 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)' : undefined,
          }}
        >
          <MangaReaderPageSurface
            imageLoadState={getPageImageLoadState(pages[activePage])}
            page={pages[activePage]}
            pageIndex={activePage}
            readerAppearanceSettings={readerAppearanceSettings}
            selectedVolumeTitle={selectedVolumeTitle}
            onPageImageLoad={onPageImageLoad}
          />
          {slideState ? (
            <MangaReaderPageSurface
              imageLoadState={getPageImageLoadState(pages[slideState.targetPage])}
              offset={getReaderPageSurfaceOffset(turnFlow, slideState.direction)}
              page={pages[slideState.targetPage]}
              pageIndex={slideState.targetPage}
              readerAppearanceSettings={readerAppearanceSettings}
              selectedVolumeTitle={selectedVolumeTitle}
              onPageImageLoad={onPageImageLoad}
            />
          ) : null}
        </div>
      )}

      {showReaderUI && pages.length > 0 ? (
        <ReaderPageProgress
          currentPage={currentPage}
          flow="horizontal"
          isPagePending={false}
          isPaginationComplete
          isSliderReversed={isMangaReaderPageTurnSliderReversed(readerAppearanceSettings.pageTurnDirection)}
          onPageChange={goToRequestedPage}
          onReaderActivity={onReaderActivity}
          pageCount={pages.length}
          totalPages={pages.length}
        />
      ) : null}
    </div>
  );
}

function MangaReaderPageSurface({
  imageLoadState,
  offset,
  onPageImageLoad,
  page,
  pageIndex,
  readerAppearanceSettings,
  selectedVolumeTitle,
}: {
  imageLoadState: MangaReaderPageImageLoadState;
  offset?: string;
  onPageImageLoad: (pageIndex: number) => void;
  page: MangaReaderPage | undefined;
  pageIndex: number;
  readerAppearanceSettings: MangaReaderAppearanceSettings;
  selectedVolumeTitle: string;
}) {
  if (!page) {
    return null;
  }

  return (
    <div
      className="absolute inset-0 flex items-center justify-center px-0 py-0 md:px-6"
      style={{transform: offset ? `translateX(${offset})` : undefined}}
    >
      <div
        className="flex h-full items-center justify-center"
        style={getMangaReaderPageStackStyle(readerAppearanceSettings)}
      >
        {imageLoadState.status === 'loaded' ? (
          <img
            alt={`${selectedVolumeTitle} ${messages.reader.pageLabel} ${pageIndex + 1}`}
            className="block h-auto max-h-[100dvh] w-full object-contain"
            decoding="async"
            loading="eager"
            onLoad={() => onPageImageLoad(page.index)}
            src={imageLoadState.objectUrl}
          />
        ) : (
          <MangaReaderPageLoadingState
            loadState={imageLoadState}
            pageIndex={pageIndex}
          />
        )}
      </div>
    </div>
  );
}

function MangaReaderPageLoadingState({
  loadState,
  pageIndex,
}: {
  loadState: MangaReaderPageImageLoadState;
  pageIndex: number;
}) {
  const loadedSizeLabel = loadState.loadedBytes > 0 ? formatMangaReaderPageBytes(loadState.loadedBytes) : null;
  const speedLabel = formatMangaReaderPageSpeed(loadState.speedBytesPerSecond);
  const percent = getMangaReaderPageLoadPercent(loadState);
  const transferLabel = loadedSizeLabel
    ? messages.reader.mangaPageLoadTransfer(loadedSizeLabel, speedLabel)
    : null;
  const isError = loadState.status === 'error';

  return (
    <div className="flex h-full w-full items-center justify-center px-6">
      <div className="w-full max-w-xs rounded-lg border border-border-subtle bg-surface/90 px-5 py-4 text-center shadow-sm">
        <div className="text-xs font-semibold uppercase tracking-wider text-fg-tertiary">
          {isError
            ? messages.reader.mangaPageLoadFailed(pageIndex + 1)
            : messages.reader.mangaPageLoading(pageIndex + 1)}
        </div>

        {percent !== null ? (
          <div className="mt-2 text-2xl font-bold text-fg-primary">
            {messages.reader.mangaPageLoadPercent(percent)}
          </div>
        ) : null}

        {percent !== null && !isError ? (
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-surface-muted">
            <div
              className="h-full rounded-full bg-accent transition-[width] duration-150"
              style={{width: `${percent}%`}}
            />
          </div>
        ) : null}

        {transferLabel ? (
          <div className="mt-3 text-xs font-medium text-fg-secondary">
            {transferLabel}
          </div>
        ) : null}
      </div>
    </div>
  );
}

function clampMangaReaderPageIndex(pageIndex: number, pageCount: number) {
  return Math.min(Math.max(pageIndex, 0), Math.max(pageCount - 1, 0));
}

function getMangaReaderPageLoadPercent(loadState: MangaReaderPageImageLoadState) {
  if (!loadState.totalBytes || loadState.totalBytes <= 0 || loadState.loadedBytes <= 0) {
    return null;
  }

  return Math.min(100, Math.max(1, Math.floor((loadState.loadedBytes / loadState.totalBytes) * 100)));
}

function formatMangaReaderPageSpeed(bytesPerSecond: number | null) {
  if (!bytesPerSecond || bytesPerSecond <= 0) {
    return null;
  }

  return `${formatMangaReaderPageBytes(bytesPerSecond)}/s`;
}

function formatMangaReaderPageBytes(bytes: number) {
  if (bytes < 1024) {
    return `${Math.max(0, Math.round(bytes))} B`;
  }

  const units = ['KB', 'MB', 'GB'] as const;
  let value = bytes / 1024;
  let unitIndex = 0;

  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }

  return `${value >= 10 ? value.toFixed(0) : value.toFixed(1)} ${units[unitIndex]}`;
}
