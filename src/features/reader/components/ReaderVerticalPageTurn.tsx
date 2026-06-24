import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
  type PointerEvent,
  type WheelEvent,
} from 'react';

import type {ReaderAppearanceSettings} from '@/features/reader/config/appearanceSettings';
import {useVerticalPagination} from '@/features/reader/hooks/useVerticalPagination';
import {getReaderContentStyle} from '@/features/reader/models/readerAppearanceSettings';
import {hasActiveReaderTextSelection} from '@/features/reader/models/textSelection';
import {messages} from '@/i18n';
import type {ReaderVerticalPageTurnProps} from './ReaderVerticalPageTurnTypes';
import {ReaderVerticalPageProgress} from './ReaderVerticalPageProgress';
import {ReaderVerticalPageSurface} from './ReaderVerticalPageSurface';
import {
  useReaderVerticalPageSlide,
  type ReaderVerticalPageDirection,
} from './useReaderVerticalPageSlide';
import {useReaderVerticalPageKeys} from './useReaderVerticalPageKeys';
import {useReaderVerticalChapterTurn} from './useReaderVerticalChapterTurn';
import {
  getReaderPageTurnPointerZone,
  isReaderPageTurnControlTarget,
  resetReaderPageTurnHoverCursor,
  updateReaderPageTurnHoverCursor,
} from './readerPageTurnPointer';
import {
  clampVerticalPageOffset,
  pageHtmlContainsElementId,
  releaseVerticalPagePointer,
} from './readerVerticalPageDom';

export function ReaderVerticalPageTurn({
  bookId,
  chapterCacheVersion,
  chapterId,
  chapterParagraphs,
  chapterTitle,
  contentContainerRef,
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
}: ReaderVerticalPageTurnProps) {
  const [frameElement, setFrameElement] = useState<HTMLDivElement | null>(null);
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
  } = useVerticalPagination({
    bookId,
    chapterCacheVersion,
    chapterId,
    chapterParagraphs,
    chapterTitle,
    frameElement,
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
  } = useReaderVerticalPageSlide({
    commitPage,
  });
  const {isChapterTurnActive, turnToAdjacentChapter} = useReaderVerticalChapterTurn(frameElement);
  const contentStyle: CSSProperties = {
    ...getReaderContentStyle(readerAppearanceSettings),
    height: '100%',
    overflow: 'hidden',
    '--reader-vertical-page-margin-bottom': `${readerAppearanceSettings.verticalMarginBottom}rem`,
    '--reader-vertical-page-margin-left': `${readerAppearanceSettings.horizontalMarginLeft}rem`,
    '--reader-vertical-page-margin-right': `${readerAppearanceSettings.horizontalMarginRight}rem`,
    '--reader-vertical-page-margin-top': `${readerAppearanceSettings.verticalMarginTop}rem`,
    width: '100%',
  } as CSSProperties;
  const activePage = slideState?.basePage ?? currentPage;

  useEffect(() => {
    const readerElement = readerRef.current;

    if (!readerElement) {
      return;
    }

    readerElement.dataset.readerVerticalPageIndex = String(currentPage);
    readerElement.dataset.readerVerticalPageCount = String(Math.max(totalPages, currentPage + 1));
    onReaderProgressChange();

    return () => {
      delete readerElement.dataset.readerVerticalPageIndex;
      delete readerElement.dataset.readerVerticalPageCount;
    };
  }, [currentPage, onReaderProgressChange, readerRef, totalPages]);

  useEffect(() => {
    const readerElement = readerRef.current;

    if (!readerElement) {
      return;
    }

    const handleRestore = () => {
      const progress = Number(readerElement.dataset.readerVerticalRestoreProgress);
      restoreProgressRef.current = Number.isFinite(progress) ? Math.min(Math.max(progress, 0), 1) : null;
      applyRestoreProgress();
    };

    readerElement.addEventListener('reader-vertical-page-restore', handleRestore);

    return () => {
      readerElement.removeEventListener('reader-vertical-page-restore', handleRestore);
    };
  });

  useEffect(() => {
    const readerElement = readerRef.current;

    if (!readerElement) {
      return;
    }

    const handleFragmentTarget = () => {
      const fragmentId = readerElement.dataset.readerVerticalTargetFragment;
      targetFragmentRef.current = fragmentId && fragmentId.length > 0 ? fragmentId : null;
      delete readerElement.dataset.readerVerticalTargetFragment;
      applyTargetFragment();
    };

    readerElement.addEventListener('reader-vertical-page-fragment', handleFragmentTarget);

    return () => {
      readerElement.removeEventListener('reader-vertical-page-fragment', handleFragmentTarget);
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

  useReaderVerticalPageKeys({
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

    const direction: ReaderVerticalPageDirection = deltaX > 0 ? 1 : -1;
    const targetPage = pointer.basePage + direction;

    if (targetPage < 0 || (targetPage >= pages.length && !ensurePages(targetPage + 1))) {
      updateSlideState(null);
      return;
    }

    event.preventDefault();
    updateSlideState(createDraggingSlide(pointer.basePage, targetPage, direction, clampVerticalPageOffset(deltaX)));
  };

  const handlePointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const pointer = pointerRef.current;
    pointerRef.current = null;

    if (!pointer || pointer.id !== event.pointerId) {
      releaseVerticalPagePointer(event);
      return;
    }

    releaseVerticalPagePointer(event);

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

    if (deltaX > 0) {
      goToNextPage();
    } else {
      goToPreviousPage();
    }
  };

  const handlePointerCancel = (event: PointerEvent<HTMLDivElement>) => {
    releaseVerticalPagePointer(event);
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

    pointerZone === 'left' ? goToNextPage() : goToPreviousPage();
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
      className="reader-content-container reader-vertical-page-turn relative h-[100dvh] min-h-[100dvh] w-[100dvw] overflow-hidden"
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
      {isPagePending || pages.length === 0 || activePage >= pages.length ? (
        <div className="flex h-full w-full items-center justify-center px-6 text-sm text-fg-secondary">
          {messages.reader.loading}
        </div>
      ) : (
        <div
          className="reader-vertical-page-track absolute inset-0"
          style={{
            transform: slideState ? `translate3d(${slideState.offsetPx}px, 0, 0)` : undefined,
            transition: slideState?.phase === 'settling' ? 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)' : undefined,
          }}
        >
          <ReaderVerticalPageSurface
            html={pages[activePage] ?? ''}
            onReaderLinkClick={onReaderLinkClick}
            readerAppearanceSettings={readerAppearanceSettings}
            style={contentStyle}
          />
          {slideState && (
            <ReaderVerticalPageSurface
              html={pages[slideState.targetPage] ?? ''}
              offset={slideState.direction === 1 ? '-100%' : '100%'}
              onReaderLinkClick={onReaderLinkClick}
              readerAppearanceSettings={readerAppearanceSettings}
              style={contentStyle}
            />
          )}
        </div>
      )}

      {showReaderUI && (
        <ReaderVerticalPageProgress
          currentPage={currentPage}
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
