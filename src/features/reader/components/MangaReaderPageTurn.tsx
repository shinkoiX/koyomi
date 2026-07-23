import {Fragment, useState, type CSSProperties, type RefObject} from 'react';

import type {MangaReaderPage, ReaderCacheSettings} from '@/features/library/models/types';
import type {MangaReaderAppearanceSettings} from '@/features/reader/config/mangaAppearanceSettings';
import {
  getMangaReaderPageTurnSlideFlow,
  isMangaReaderPageTurnSliderReversed,
} from '@/features/reader/models/mangaPageTurnDirection';
import {
  getMangaReaderPageStackStyle,
  getMangaReaderPageTurnImageStyle,
} from '@/features/reader/models/mangaReaderAppearanceSettings';
import {messages} from '@/i18n';

import {
  getReaderPageTurnPointerZone,
  isReaderPageTurnControlTarget,
  pageTurnNextCursor,
  pageTurnPreviousCursor,
  resetReaderPageTurnHoverCursor,
} from './readerPageTurnPointer';
import {ReaderPageProgress} from './ReaderPageProgress';
import {handleReaderCenterDoubleClick} from './readerFullscreen';
import {useReaderChapterTurn} from './useReaderChapterTurn';
import {
  getReaderPageSurfaceOffset,
  readerPageSlideDurationMs,
  useReaderPageSlide,
} from './useReaderPageSlide';
import {
  type MangaReaderPageImageLoadState,
  useMangaReaderPageImageLoader,
} from './useMangaReaderPageImageLoader';
import {MangaReaderZoomControl} from './MangaReaderZoomControl';
import {ReaderToast} from './ReaderToast';
import {
  useMangaReaderNativeZoomBlocker,
  useMangaReaderPageZoom,
} from './useMangaReaderPageZoom';
import {useMangaReaderPageTurnInteraction} from './useMangaReaderPageTurnInteraction';
import {MangaReaderPageLoadingState} from './MangaReaderPageLoadingState';
import {useReaderToast} from './useReaderToast';

interface MangaReaderPageTurnProps {
  currentPageIndex: number;
  isNextVolumeAvailable: boolean;
  isPointerInteractionBlocked: (pointerId: number) => boolean;
  isPreviousVolumeAvailable: boolean;
  nextVolumePages: MangaReaderPage[];
  onNextVolume: () => void;
  onPageImageLoad: (pageIndex: number) => void;
  onPreviousVolume: () => void;
  onReaderActivity: () => void;
  onSelectPage: (pageIndex: number) => void;
  onShowReaderUI: () => void;
  pages: MangaReaderPage[];
  previousVolumePages: MangaReaderPage[];
  readerAppearanceSettings: MangaReaderAppearanceSettings;
  readerCacheSettings: ReaderCacheSettings;
  readerRef: RefObject<HTMLDivElement | null>;
  selectedVolumeTitle: string;
  showReaderUI: boolean;
}

export function MangaReaderPageTurn({
  currentPageIndex,
  isNextVolumeAvailable,
  isPointerInteractionBlocked,
  isPreviousVolumeAvailable,
  nextVolumePages,
  onNextVolume,
  onPageImageLoad,
  onPreviousVolume,
  onReaderActivity,
  onSelectPage,
  onShowReaderUI,
  pages,
  previousVolumePages,
  readerAppearanceSettings,
  readerCacheSettings,
  readerRef,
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
  const warmPageIndexes = slideState ? [] : getMangaReaderWarmPageIndexes(currentPage, pages.length);
  const activePageIdentity = pages[currentPage]?.imageUrl ?? String(currentPage);
  const {showToast, toast} = useReaderToast();
  const pageZoom = useMangaReaderPageZoom({
    resetKey: [
      currentPage,
      activePageIdentity,
      readerAppearanceSettings.pageScale,
      readerAppearanceSettings.pageTurnDirection,
    ].join(':'),
  });
  useMangaReaderNativeZoomBlocker(frameElement);
  const {getPageImageLoadState, retryPageImage} = useMangaReaderPageImageLoader({
    activePageIndexes: slideState ? [activePage, slideState.targetPage] : [activePage],
    currentPageIndex: currentPage,
    nextVolumePages,
    pages,
    previousVolumePages,
    readerCacheSettings,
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
    isPointerInteractionBlocked,
    onReaderActivity,
    onShowReaderUI,
    pageCount: pages.length,
    pageZoom,
    settleSlide,
    slideStateRef,
    turnFlow,
    updateSlideState,
  });
  const isPageProgressVisible = showReaderUI && pages.length > 0;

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
      pageZoom.resetZoom();
      turnToPage(currentPage + 1, currentPage, 1);
      return;
    }

    if (isNextVolumeAvailable) {
      pageZoom.resetZoom();
      turnToAdjacentChapter('next', onNextVolume);
      return;
    }

    showToast(messages.reader.lastPage);
  }

  function goToPreviousPage() {
    if (isPagePending || isChapterTurnActive()) {
      return;
    }

    if (currentPage > 0) {
      pageZoom.resetZoom();
      turnToPage(currentPage - 1, currentPage, -1);
      return;
    }

    if (isPreviousVolumeAvailable) {
      pageZoom.resetZoom();
      turnToAdjacentChapter('previous', onPreviousVolume);
      return;
    }

    showToast(messages.reader.firstPage);
  }

  function goToRequestedPage(pageIndex: number) {
    const nextPage = clampMangaReaderPageIndex(pageIndex, pages.length);
    pageZoom.resetZoom();
    turnToPage(nextPage, currentPage, nextPage > currentPage ? 1 : -1);
  }

  return (
    <div
      ref={setFrameElement}
      className="reader-content-container reader-manga-page-turn relative h-[100dvh] min-h-[100dvh] w-[100dvw] overflow-hidden"
      onClick={handleClick}
      onDoubleClick={(event) => {
        handleReaderCenterDoubleClick(
          event,
          readerAppearanceSettings.doubleClickFullscreenMode,
          readerRef.current,
        );
      }}
      onMouseLeave={resetReaderPageTurnHoverCursor}
      onMouseMove={(event) => {
        if (pageZoom.isZoomed()) {
          resetReaderPageTurnHoverCursor(event);
          return;
        }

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
      style={{touchAction: 'none'}}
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
            transition: slideState?.phase === 'settling' ? `transform ${readerPageSlideDurationMs}ms cubic-bezier(0.22, 1, 0.36, 1)` : undefined,
          }}
        >
          <Fragment key={activePage}>
            <MangaReaderPageSurface
              imageLoadState={getPageImageLoadState(pages[activePage])}
              onRetryPageImage={retryPageImage}
              onZoomSurfaceElement={pageZoom.setZoomSurfaceElement}
              onZoomTargetElement={pageZoom.setZoomTargetElement}
              page={pages[activePage]}
              pageIndex={activePage}
              readerAppearanceSettings={readerAppearanceSettings}
              selectedVolumeTitle={selectedVolumeTitle}
              zoomStyle={pageZoom.getZoomStyle()}
              onPageImageLoad={onPageImageLoad}
            />
          </Fragment>
          {slideState ? (
            <Fragment key={slideState.targetPage}>
              <MangaReaderPageSurface
                imageLoadState={getPageImageLoadState(pages[slideState.targetPage])}
                onRetryPageImage={retryPageImage}
                offset={getReaderPageSurfaceOffset(turnFlow, slideState.direction)}
                page={pages[slideState.targetPage]}
                pageIndex={slideState.targetPage}
                readerAppearanceSettings={readerAppearanceSettings}
                selectedVolumeTitle={selectedVolumeTitle}
                onPageImageLoad={onPageImageLoad}
              />
            </Fragment>
          ) : warmPageIndexes.map((pageIndex) => (
            <Fragment key={pageIndex}>
              <MangaReaderPageSurface
                imageLoadState={getPageImageLoadState(pages[pageIndex])}
                onRetryPageImage={retryPageImage}
                isWarmSurface
                offset={getReaderPageSurfaceOffset(turnFlow, pageIndex > currentPage ? 1 : -1)}
                page={pages[pageIndex]}
                pageIndex={pageIndex}
                readerAppearanceSettings={readerAppearanceSettings}
                selectedVolumeTitle={selectedVolumeTitle}
                onPageImageLoad={onPageImageLoad}
              />
            </Fragment>
          ))}
        </div>
      )}

      {pageZoom.isZoomed() ? (
        <MangaReaderZoomControl
          isRaised={isPageProgressVisible}
          onReaderActivity={onReaderActivity}
          onResetZoom={pageZoom.resetZoom}
          zoomPercentLabel={pageZoom.zoomPercentLabel}
        />
      ) : null}

      {isPageProgressVisible ? (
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
      {toast ? <ReaderToast message={toast.message} /> : null}
    </div>
  );
}

function MangaReaderPageSurface({
  imageLoadState,
  isWarmSurface = false,
  offset,
  onPageImageLoad,
  onRetryPageImage,
  onZoomSurfaceElement,
  onZoomTargetElement,
  page,
  pageIndex,
  readerAppearanceSettings,
  selectedVolumeTitle,
  zoomStyle,
}: {
  imageLoadState: MangaReaderPageImageLoadState;
  isWarmSurface?: boolean;
  offset?: string;
  onPageImageLoad: (pageIndex: number) => void;
  onRetryPageImage: (page: MangaReaderPage) => void;
  onZoomSurfaceElement?: (element: HTMLDivElement | null) => void;
  onZoomTargetElement?: (element: HTMLImageElement | null) => void;
  page: MangaReaderPage | undefined;
  pageIndex: number;
  readerAppearanceSettings: MangaReaderAppearanceSettings;
  selectedVolumeTitle: string;
  zoomStyle?: CSSProperties;
}) {
  if (!page) {
    return null;
  }

  if (isWarmSurface && imageLoadState.status !== 'loaded') {
    return null;
  }

  return (
    <div
      ref={onZoomSurfaceElement}
      aria-hidden={isWarmSurface ? true : undefined}
      className="absolute inset-0 flex items-center justify-center overflow-hidden px-0 py-0 md:px-6"
      style={{transform: offset ? `translateX(${offset})` : undefined}}
    >
      <div
        className="flex h-full items-center justify-center"
        style={getMangaReaderPageStackStyle(readerAppearanceSettings)}
      >
        {imageLoadState.status === 'loaded' ? (
          <img
            ref={onZoomTargetElement}
            alt={isWarmSurface ? '' : `${selectedVolumeTitle} ${messages.reader.pageLabel} ${pageIndex + 1}`}
            className="manga-reader-image block h-auto w-full select-none object-contain"
            data-manga-image-url={page.imageUrl}
            data-manga-page-index={page.index}
            data-manga-reader-image="true"
            decoding="async"
            draggable={false}
            fetchPriority={isWarmSurface ? 'low' : 'high'}
            loading="eager"
            onLoad={isWarmSurface ? undefined : () => onPageImageLoad(page.index)}
            src={imageLoadState.objectUrl}
            style={{
              ...getMangaReaderPageTurnImageStyle(readerAppearanceSettings),
              ...zoomStyle,
            }}
          />
        ) : (
          <MangaReaderPageLoadingState
            loadState={imageLoadState}
            onRetry={() => onRetryPageImage(page)}
            pageIndex={pageIndex}
          />
        )}
      </div>
    </div>
  );
}

function getMangaReaderWarmPageIndexes(currentPageIndex: number, pageCount: number) {
  return [currentPageIndex - 1, currentPageIndex + 1]
    .filter((pageIndex) => pageIndex >= 0 && pageIndex < pageCount);
}

function clampMangaReaderPageIndex(pageIndex: number, pageCount: number) {
  return Math.min(Math.max(pageIndex, 0), Math.max(pageCount - 1, 0));
}
