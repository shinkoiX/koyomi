import {
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type PointerEvent,
  type WheelEvent,
} from 'react';

import {useReaderPagination} from '@/features/reader/hooks/useReaderPagination';
import {
  getReaderPageSurfaceOffset,
  useReaderPageSlide,
} from '@/features/reader/components/useReaderPageSlide';
import {hasActiveReaderTextSelection} from '@/features/reader/models/textSelection';
import {messages} from '@/i18n';
import {
  getReaderPageTurnPointerZone,
  isReaderPageTurnControlTarget,
  resetReaderPageTurnHoverCursor,
  updateReaderPageTurnHoverCursor,
} from './readerPageTurnPointer';
import {
  clampReaderPageOffset,
  pageHtmlContainsElementId,
  releaseReaderPagePointer,
} from './readerPageDom';
import {
  getReaderPageDatasetKeys,
  getReaderPageDirectionFromDelta,
  getReaderPageDirectionFromPointerZone,
} from './readerPageTurnFlow';
import {ReaderPageProgress} from './ReaderPageProgress';
import {ReaderPageSurface} from './ReaderPageSurface';
import type {ReaderPageTurnProps} from './ReaderPageTurnTypes';
import {getReaderPageContentStyle, getReaderPageMarginStyles} from './readerPageStyles';
import {useReaderChapterTurn} from './useReaderChapterTurn';
import {useReaderPageKeys} from './useReaderPageKeys';

export function ReaderPageTurn({
  bookId,
  chapterCacheVersion,
  chapterId,
  chapterParagraphs,
  chapterTitle,
  contentContainerRef,
  flow,
  getCachedChapterEntry,
  isNextChapterAvailable,
  isPreviousChapterAvailable,
  nextChapterId,
  onNextChapter,
  onPreviousChapter,
  onReaderLinkClick,
  onReaderProgressChange,
  onShowReaderUI,
  pagePosition,
  previousChapterId,
  readerAppearanceSettings,
  readerRef,
  showReaderUI,
}: ReaderPageTurnProps) {
  const [frameElement, setFrameElement] = useState<HTMLDivElement | null>(null);
  const [pageFrameElement, setPageFrameElement] = useState<HTMLDivElement | null>(null);
  const pointerRef = useRef<{
    basePage: number;
    id: number;
    moved: boolean;
    x: number;
    y: number;
  } | null>(null);
  const restoreProgressRef = useRef<number | null>(null);
  const targetFragmentRef = useRef<string | null>(null);
  const suppressNextClickRef = useRef(false);
  const {
    currentPage,
    ensurePages,
    goToPage: commitPage,
    isPagePending,
    isPaginationComplete,
    pages,
    totalPages,
  } = useReaderPagination({
    bookId,
    chapterCacheVersion,
    chapterId,
    chapterParagraphs,
    chapterTitle,
    flow,
    frameElement: pageFrameElement,
    getCachedChapterEntry,
    nextChapterId,
    pagePosition,
    previousChapterId,
    readerAppearanceSettings,
  });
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
    flow,
  });
  const {isChapterTurnActive, turnToAdjacentChapter} = useReaderChapterTurn(frameElement, flow);
  const contentStyle = getReaderPageContentStyle(readerAppearanceSettings);
  const {pageFrameStyle, pageSurfaceStyle} = getReaderPageMarginStyles(readerAppearanceSettings);
  const activePage = slideState?.basePage ?? currentPage;
  const datasetKeys = getReaderPageDatasetKeys(flow);

  useEffect(() => {
    const readerElement = readerRef.current;

    if (!readerElement) {
      return;
    }

    readerElement.dataset[datasetKeys.pageIndex] = String(currentPage);
    readerElement.dataset[datasetKeys.pageCount] = String(Math.max(totalPages, currentPage + 1));
    onReaderProgressChange();

    return () => {
      delete readerElement.dataset[datasetKeys.pageIndex];
      delete readerElement.dataset[datasetKeys.pageCount];
    };
  }, [currentPage, datasetKeys.pageCount, datasetKeys.pageIndex, onReaderProgressChange, readerRef, totalPages]);

  useEffect(() => {
    const readerElement = readerRef.current;

    if (!readerElement) {
      return;
    }

    const handleRestore = () => {
      const progress = Number(readerElement.dataset[datasetKeys.restoreProgress]);
      restoreProgressRef.current = Number.isFinite(progress) ? Math.min(Math.max(progress, 0), 1) : null;
      applyRestoreProgress();
    };

    readerElement.addEventListener(datasetKeys.restoreEvent, handleRestore);

    return () => {
      readerElement.removeEventListener(datasetKeys.restoreEvent, handleRestore);
    };
  });

  useEffect(() => {
    const readerElement = readerRef.current;

    if (!readerElement) {
      return;
    }

    const handleFragmentTarget = () => {
      const fragmentId = readerElement.dataset[datasetKeys.targetFragment];
      targetFragmentRef.current = fragmentId && fragmentId.length > 0 ? fragmentId : null;
      delete readerElement.dataset[datasetKeys.targetFragment];
      applyTargetFragment();
    };

    readerElement.addEventListener(datasetKeys.fragmentEvent, handleFragmentTarget);

    return () => {
      readerElement.removeEventListener(datasetKeys.fragmentEvent, handleFragmentTarget);
    };
  });

  useEffect(() => {
    applyRestoreProgress();
  }, [pages.length, isPaginationComplete]);

  useEffect(() => {
    applyTargetFragment();
  }, [pages.length, isPaginationComplete]);

  const setContentContainerElement = (node: HTMLDivElement | null) => {
    contentContainerRef.current = node;
    setFrameElement(node);
  };

  const goToNextPage = () => {
    if (isPagePending || isChapterTurnActive()) {
      return;
    }

    const nextPage = currentPage + 1;

    if (nextPage < pages.length || ensurePages(nextPage + 1)) {
      turnToPage(nextPage, currentPage, 1);
      return;
    }

    if (!isPaginationComplete || !isNextChapterAvailable) {
      return;
    }

    turnToAdjacentChapter('next', onNextChapter);
  };

  const goToPreviousPage = () => {
    if (isPagePending || isChapterTurnActive()) {
      return;
    }

    if (currentPage > 0) {
      turnToPage(currentPage - 1, currentPage, -1);
      return;
    }

    if (isPreviousChapterAvailable) {
      turnToAdjacentChapter('previous', onPreviousChapter);
    }
  };

  useReaderPageKeys({
    flow,
    onNextPage: goToNextPage,
    onPreviousPage: goToPreviousPage,
  });

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse' || isPagePending || isChapterTurnActive()) {
      return;
    }

    const activeSlide = slideStateRef.current;
    const basePage = activeSlide?.phase === 'settling' ? activeSlide.settlePage : currentPage;

    if (activeSlide?.phase === 'settling') {
      clearSettleTimeout();
      commitPage(activeSlide.settlePage);
      updateSlideState(null);
    }

    pointerRef.current = {
      basePage,
      id: event.pointerId,
      moved: false,
      x: event.clientX,
      y: event.clientY,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const pointer = pointerRef.current;

    if (!pointer || pointer.id !== event.pointerId) {
      return;
    }

    const deltaX = event.clientX - pointer.x;
    const deltaY = event.clientY - pointer.y;
    const absX = Math.abs(deltaX);
    const absY = Math.abs(deltaY);

    if (Math.hypot(deltaX, deltaY) > 10) {
      pointer.moved = true;
    }

    if (absX < 8 || absX < absY * 1.2) {
      return;
    }

    const direction = getReaderPageDirectionFromDelta(flow, deltaX);
    const targetPage = pointer.basePage + direction;

    if (targetPage < 0 || (targetPage >= pages.length && !ensurePages(targetPage + 1))) {
      updateSlideState(null);
      return;
    }

    event.preventDefault();
    updateSlideState(createDraggingSlide(pointer.basePage, targetPage, direction, clampReaderPageOffset(deltaX)));
  };

  const handlePointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const pointer = pointerRef.current;
    pointerRef.current = null;

    if (!pointer || pointer.id !== event.pointerId) {
      releaseReaderPagePointer(event);
      return;
    }

    releaseReaderPagePointer(event);

    if (hasActiveReaderTextSelection(event.currentTarget)) {
      updateSlideState(null);
      return;
    }

    if (pointer.moved) {
      suppressNextClickRef.current = true;
      window.setTimeout(() => {
        suppressNextClickRef.current = false;
      }, 400);
    }

    const deltaX = event.clientX - pointer.x;
    const deltaY = event.clientY - pointer.y;
    const activeSlide = slideStateRef.current;

    if (activeSlide?.phase === 'dragging') {
      event.stopPropagation();
      event.preventDefault();

      const commitThreshold = Math.min(Math.max(window.innerWidth * 0.14, 36), 80);
      const passedDragThreshold = Math.abs(deltaX) >= commitThreshold;
      const passedSwipeThreshold = Math.abs(deltaX) >= 50 && Math.abs(deltaX) >= Math.abs(deltaY) * 1.25;

      if (passedDragThreshold || passedSwipeThreshold) {
        settleSlide(activeSlide, true);
      } else {
        settleSlide(activeSlide, false);
      }
      return;
    }

    if (Math.abs(deltaX) < 50 || Math.abs(deltaX) < Math.abs(deltaY) * 1.25) {
      return;
    }

    getReaderPageDirectionFromDelta(flow, deltaX) === 1 ? goToNextPage() : goToPreviousPage();
  };

  const handlePointerCancel = (event: PointerEvent<HTMLDivElement>) => {
    releaseReaderPagePointer(event);
    pointerRef.current = null;

    if (slideStateRef.current) {
      settleSlide(slideStateRef.current, false);
    }
  };

  const handleClick = (event: MouseEvent<HTMLDivElement>) => {
    if (suppressNextClickRef.current) {
      suppressNextClickRef.current = false;
      return;
    }

    if (hasActiveReaderTextSelection(event.currentTarget)) {
      return;
    }

    const targetElement = event.target instanceof Element ? event.target : null;

    if (isReaderPageTurnControlTarget(targetElement)) {
      return;
    }

    if (isPagePending) {
      onShowReaderUI();
      return;
    }

    const pointerZone = getReaderPageTurnPointerZone(event.clientX);

    if (pointerZone === 'center') {
      onShowReaderUI();
      return;
    }

    getReaderPageDirectionFromPointerZone(flow, pointerZone) === 1 ? goToNextPage() : goToPreviousPage();
  };

  const handleWheel = (event: WheelEvent<HTMLDivElement>) => {
    if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) {
      return;
    }

    if (event.cancelable) {
      event.preventDefault();
    }

    if (event.deltaY > 0) {
      goToNextPage();
    } else {
      goToPreviousPage();
    }
  };

  function applyRestoreProgress() {
    if (restoreProgressRef.current === null || pages.length === 0) {
      return;
    }

    if (!isPaginationComplete) {
      return;
    }

    const pageIndex = Math.round((Math.max(totalPages, 1) - 1) * restoreProgressRef.current);

    if (commitPage(pageIndex)) {
      restoreProgressRef.current = null;
    }
  }

  function goToRequestedPage(pageIndex: number) {
    if (pageIndex >= pages.length && !ensurePages(pageIndex + 1)) {
      return;
    }

    const nextPage = Math.min(Math.max(pageIndex, 0), Math.max(pages.length - 1, 0));
    turnToPage(nextPage, currentPage, nextPage > currentPage ? 1 : -1);
  }

  function applyTargetFragment() {
    const fragmentId = targetFragmentRef.current;

    if (!fragmentId) {
      return;
    }

    const targetPage = pages.findIndex((pageHtml) => pageHtmlContainsElementId(pageHtml, fragmentId));

    if (targetPage >= 0) {
      goToRequestedPage(targetPage);
      targetFragmentRef.current = null;
      return;
    }

    if (!isPaginationComplete) {
      ensurePages(pages.length + 8);
      return;
    }

    targetFragmentRef.current = null;
  }

  return (
    <div
      ref={setContentContainerElement}
      className={`reader-content-container reader-${flow}-page-turn relative h-[100dvh] min-h-[100dvh] w-[100dvw] overflow-hidden`}
      onClick={handleClick}
      onMouseLeave={resetReaderPageTurnHoverCursor}
      onMouseMove={updateReaderPageTurnHoverCursor}
      onPointerCancel={handlePointerCancel}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onWheel={handleWheel}
      style={{touchAction: 'none'}}
    >
      <div
        ref={setPageFrameElement}
        aria-hidden="true"
        className="pointer-events-none absolute"
        style={pageFrameStyle}
      />
      {isPagePending || pages.length === 0 || activePage >= pages.length ? (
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
          <ReaderPageSurface
            flow={flow}
            html={pages[activePage] ?? ''}
            onReaderLinkClick={onReaderLinkClick}
            readerAppearanceSettings={readerAppearanceSettings}
            surfaceStyle={pageSurfaceStyle}
            style={contentStyle}
          />
          {slideState && (
            <ReaderPageSurface
              flow={flow}
              html={pages[slideState.targetPage] ?? ''}
              offset={getReaderPageSurfaceOffset(flow, slideState.direction)}
              onReaderLinkClick={onReaderLinkClick}
              readerAppearanceSettings={readerAppearanceSettings}
              surfaceStyle={pageSurfaceStyle}
              style={contentStyle}
            />
          )}
        </div>
      )}

      {showReaderUI && (
        <ReaderPageProgress
          currentPage={currentPage}
          flow={flow}
          isPagePending={isPagePending}
          isPaginationComplete={isPaginationComplete}
          onPageChange={goToRequestedPage}
          pageCount={pages.length}
          totalPages={totalPages}
        />
      )}
    </div>
  );
}
