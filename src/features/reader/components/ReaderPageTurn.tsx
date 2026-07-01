import {
  useEffect,
  useRef,
  useState,
} from 'react';

import {useReaderPagination} from '@/features/reader/hooks/useReaderPagination';
import {
  getReaderPageSurfaceOffset,
  readerPageSlideDurationMs,
  useReaderPageSlide,
} from '@/features/reader/components/useReaderPageSlide';
import {messages} from '@/i18n';
import {
  resetReaderPageTurnHoverCursor,
  updateReaderPageTurnHoverCursor,
} from './readerPageTurnPointer';
import {pageHtmlContainsElementId} from './readerPageDom';
import {handleReaderCenterDoubleClick} from './readerFullscreen';
import {getReaderPageDatasetKeys} from './readerPageTurnFlow';
import {ReaderPageProgress} from './ReaderPageProgress';
import {ReaderPageSurface} from './ReaderPageSurface';
import type {ReaderPageTurnProps} from './ReaderPageTurnTypes';
import {getReaderPageContentStyle, getReaderPageMarginStyles} from './readerPageStyles';
import {ReaderToast} from './ReaderToast';
import {useReaderChapterTurn} from './useReaderChapterTurn';
import {useReaderPageKeys} from './useReaderPageKeys';
import {useReaderPageTurnInteraction} from './useReaderPageTurnInteraction';
import {useReaderToast} from './useReaderToast';

interface ReaderPageRestoreTarget {
  chapterProgress: number;
  paragraphIndex: number | null;
}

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
  isRestoringProgress,
  nextChapterId,
  onNextChapter,
  onPreviousChapter,
  onReaderActivity,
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
  const [restoreTarget, setRestoreTarget] = useState<ReaderPageRestoreTarget | null>(null);
  const targetFragmentRef = useRef<string | null>(null);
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
    paginationPriority: isRestoringProgress ? 'restore' : 'normal',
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
  const {pageFrameStyle, pageSurfaceStyle} = getReaderPageMarginStyles(readerAppearanceSettings, flow);
  const activePage = slideState?.basePage ?? currentPage;
  const datasetKeys = getReaderPageDatasetKeys(flow);
  const isReaderPagePending = isPagePending || isRestoringProgress || restoreTarget !== null;
  const {showToast, toast} = useReaderToast();

  useEffect(() => {
    const readerElement = readerRef.current;

    if (!readerElement) {
      return;
    }

    readerElement.dataset[datasetKeys.pageIndex] = String(currentPage);
    readerElement.dataset[datasetKeys.pageCount] = String(Math.max(totalPages, currentPage + 1));
    readerElement.dataset[datasetKeys.paginationComplete] = String(isPaginationComplete);
    onReaderProgressChange();

    return () => {
      delete readerElement.dataset[datasetKeys.pageIndex];
      delete readerElement.dataset[datasetKeys.pageCount];
      delete readerElement.dataset[datasetKeys.paginationComplete];
    };
  }, [
    currentPage,
    datasetKeys.pageCount,
    datasetKeys.pageIndex,
    datasetKeys.paginationComplete,
    isPaginationComplete,
    onReaderProgressChange,
    readerRef,
    totalPages,
  ]);

  useEffect(() => {
    const readerElement = readerRef.current;

    if (!readerElement) {
      return;
    }

    const handleRestore = () => {
      const nextRestoreTarget = readRestoreTarget(readerElement);

      if (nextRestoreTarget === null) {
        finishRestoreProgress();
        return;
      }

      setRestoreTarget(nextRestoreTarget);
    };

    readerElement.addEventListener(datasetKeys.restoreEvent, handleRestore);

    if (readerElement.dataset[datasetKeys.restoreProgress] !== undefined) {
      handleRestore();
    }

    return () => {
      readerElement.removeEventListener(datasetKeys.restoreEvent, handleRestore);
    };
  }, [
    datasetKeys.restoreEvent,
    datasetKeys.restoreParagraphIndex,
    datasetKeys.restoreProgress,
    readerRef,
  ]);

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
  }, [isPagePending, isPaginationComplete, pages, restoreTarget, totalPages]);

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

    if (!isPaginationComplete) {
      return;
    }

    if (isNextChapterAvailable) {
      turnToAdjacentChapter('next', onNextChapter);
      return;
    }

    showToast(messages.reader.lastPage);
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
      return;
    }

    showToast(messages.reader.firstPage);
  };

  useReaderPageKeys({
    flow,
    onNextPage: goToNextPage,
    onPreviousPage: goToPreviousPage,
  });
  const {
    handleClick,
    handlePointerCancel,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
    handleWheel,
  } = useReaderPageTurnInteraction({
    clearSettleTimeout,
    commitPage,
    createDraggingSlide,
    currentPage,
    ensurePages,
    flow,
    goToNextPage,
    goToPreviousPage,
    isChapterTurnActive,
    isPagePending: isReaderPagePending,
    onReaderActivity,
    onShowReaderUI,
    pages,
    settleSlide,
    slideStateRef,
    updateSlideState,
  });

  function applyRestoreProgress(target = restoreTarget) {
    if (!target || pages.length === 0) {
      return;
    }

    const paragraphPageIndex = getRestoreParagraphPageIndex(target);

    if (paragraphPageIndex !== null) {
      if (commitPage(paragraphPageIndex, {ignorePending: true})) {
        finishRestoreProgress();
      }
      return;
    }

    if (target.paragraphIndex !== null && !isPaginationComplete) {
      ensurePages(pages.length + 8, 'restore');
      return;
    }

    if (target.chapterProgress > 0 && !isPaginationComplete) {
      return;
    }

    const pageIndex = target.chapterProgress <= 0
      ? 0
      : Math.round((Math.max(totalPages, 1) - 1) * target.chapterProgress);

    if (commitPage(pageIndex, {ignorePending: true})) {
      finishRestoreProgress();
    }
  }

  function readRestoreTarget(readerElement: HTMLDivElement): ReaderPageRestoreTarget | null {
    const chapterProgress = Number(readerElement.dataset[datasetKeys.restoreProgress]);

    if (!Number.isFinite(chapterProgress)) {
      return null;
    }

    return {
      chapterProgress: Math.min(Math.max(chapterProgress, 0), 1),
      paragraphIndex: readRestoreParagraphIndex(readerElement),
    };
  }

  function getRestoreParagraphPageIndex(target: ReaderPageRestoreTarget) {
    if (target.paragraphIndex === null) {
      return null;
    }

    const pageIndex = pages.findIndex((pageHtml) => pageHtmlContainsParagraphIndex(pageHtml, target.paragraphIndex));

    return pageIndex >= 0 ? pageIndex : null;
  }

  function readRestoreParagraphIndex(readerElement: HTMLDivElement) {
    const paragraphIndex = Number(readerElement.dataset[datasetKeys.restoreParagraphIndex]);

    return Number.isInteger(paragraphIndex) && paragraphIndex >= 0 ? paragraphIndex : null;
  }

  function finishRestoreProgress() {
    setRestoreTarget(null);
    const readerElement = readerRef.current;

    if (!readerElement) {
      return;
    }

    delete readerElement.dataset[datasetKeys.restoreProgress];
    delete readerElement.dataset[datasetKeys.restoreParagraphIndex];
    readerElement.dispatchEvent(new CustomEvent(datasetKeys.restoreAppliedEvent));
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
      onDoubleClick={(event) => {
        handleReaderCenterDoubleClick(
          event,
          readerAppearanceSettings.doubleClickFullscreenMode,
          readerRef.current,
        );
      }}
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
      {isReaderPagePending || pages.length === 0 || activePage >= pages.length ? (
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

      {showReaderUI && !isReaderPagePending && (
        <ReaderPageProgress
          currentPage={currentPage}
          flow={flow}
          isPagePending={isPagePending}
          isPaginationComplete={isPaginationComplete}
          onReaderActivity={onReaderActivity}
          onPageChange={goToRequestedPage}
          pageCount={pages.length}
          totalPages={totalPages}
        />
      )}
      {toast ? <ReaderToast message={toast.message} /> : null}
    </div>
  );
}

function pageHtmlContainsParagraphIndex(pageHtml: string, paragraphIndex: number) {
  return pageHtml.includes(`data-reader-paragraph-index="${paragraphIndex}"`);
}
