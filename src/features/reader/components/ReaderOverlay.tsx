import {useEffect, useRef, type MouseEvent, type PointerEvent, type RefObject, type UIEvent, type WheelEvent} from 'react';

import {ArrowLeft, ChevronLeft, ChevronRight, ChevronUp, List, Settings} from 'lucide-react';
import {AnimatePresence, motion} from 'motion/react';

import {messages} from '@/i18n';
import type {SelectableBook, TocChapter} from '@/features/library/models/types';
import type {
  ReaderAppearanceSettingKey,
  ReaderAppearanceSettings,
} from '@/features/reader/config/appearanceSettings';
import {
  getReaderContentContainerStyle,
  getReaderSurfaceClassName,
} from '@/features/reader/models/readerAppearanceSettings';
import {isVerticalScrollReader, shiftHorizontalReaderScroll} from '@/features/reader/models/readerScrollAxis';
import {
  cancelReaderPageTurnDrag,
  dragReaderPageTurn,
  getReaderCurrentPageIndex,
  getReaderPageCount,
  getReaderPageWidth,
  isReaderPageTurnTransitioning,
  settleReaderPageTurnDrag,
  snapReaderToCurrentPage,
  scrollReaderToPage,
} from '@/features/reader/models/readerPageTurn';
import {hasActiveReaderTextSelection} from '@/features/reader/models/textSelection';

import {ReaderParagraphs} from './ReaderParagraphs';
import {ReaderPageTurnProgressIndicator} from './ReaderPageTurnProgressIndicator';
import {ReaderNextPullIndicator, ReaderPreviousPullIndicator} from './ReaderPullIndicators';
import {ReaderSelectionContextMenu} from './ReaderSelectionContextMenu';
import {ReaderSettingsSheet} from './ReaderSettingsSheet';
import {ReaderTocDrawer} from './ReaderTocDrawer';
import {ReaderVerticalPageTurn} from './ReaderVerticalPageTurn';
import {useReaderPageTurnProgress} from './useReaderPageTurnProgress';
import {useReaderPullNavigation} from './readerPullNavigation';
import {useReaderDesktopSidebar} from './useReaderDesktopSidebar';

interface ReaderOverlayProps {
  activeBook: SelectableBook | null;
  chapterParagraphs: string[];
  chapterTitle: string;
  chapters: TocChapter[];
  error: string | null;
  isOpen: boolean;
  isLoading: boolean;
  isPageTurnMode: boolean;
  isVerticalPageTurnMode: boolean;
  isSettingsOpen: boolean;
  isTocOpen: boolean;
  isNextChapterAvailable: boolean;
  isPreviousChapterAvailable: boolean;
  readerRef: RefObject<HTMLDivElement | null>;
  readerAppearanceSettings: ReaderAppearanceSettings;
  showReaderUI: boolean;
  onReaderActivity: () => void;
  onCloseReader: () => void;
  onCloseSettings: () => void;
  onCloseToc: () => void;
  onNextChapter: () => void;
  onNextPageTurn: () => void;
  onOpenSettings: () => void;
  onOpenToc: () => void;
  onPreviousChapter: () => void;
  onPreviousPageTurn: () => void;
  onReaderScroll: (event: UIEvent<HTMLDivElement>) => void;
  onReaderProgressChange: () => void;
  onReaderLinkClick: (input: {chapterId: string; fragmentId: string | null}) => void;
  onResetReaderAppearanceSettings: () => void;
  onRetry: () => void;
  onSelectChapter: (chapterId: string) => void;
  onShowReaderUI: () => void;
  onUpdateReaderAppearanceSetting: <K extends ReaderAppearanceSettingKey>(
    key: K,
    value: ReaderAppearanceSettings[K],
  ) => void;
  verticalPagePosition: 'first' | 'last' | 'keep';
}

export function ReaderOverlay({
  activeBook,
  chapterParagraphs,
  chapterTitle,
  chapters,
  error,
  isOpen,
  isLoading,
  isPageTurnMode,
  isVerticalPageTurnMode,
  isSettingsOpen,
  isTocOpen,
  isNextChapterAvailable,
  isPreviousChapterAvailable,
  readerRef,
  readerAppearanceSettings,
  showReaderUI,
  onReaderActivity,
  onCloseReader,
  onCloseSettings,
  onCloseToc,
  onNextChapter,
  onNextPageTurn,
  onOpenSettings,
  onOpenToc,
  onPreviousChapter,
  onPreviousPageTurn,
  onReaderScroll,
  onReaderProgressChange,
  onReaderLinkClick,
  onResetReaderAppearanceSettings,
  onRetry,
  onSelectChapter,
  onShowReaderUI,
  onUpdateReaderAppearanceSetting,
  verticalPagePosition,
}: ReaderOverlayProps) {
  const readerTitle = activeBook?.title ?? messages.header.brand;
  const isVerticalScroll = isVerticalScrollReader(readerAppearanceSettings);
  const hasPageTurnMode = isPageTurnMode || isVerticalPageTurnMode;
  const readerPullAxis = isVerticalScroll ? 'horizontal' : 'vertical';
  const contentContainerRef = useRef<HTMLDivElement | null>(null);
  const pageTurnPointerDragRef = useRef<{
    pointerId: number;
    startPageIndex: number;
    startX: number;
    startY: number;
    didDrag: boolean;
  } | null>(null);
  const suppressNextPageTurnClickRef = useRef(false);
  const {
    desktopSidebarState,
    handleReaderMouseLeave,
    handleReaderMouseMove,
  } = useReaderDesktopSidebar(showReaderUI, onReaderActivity);
  const {
    bottomPullIndicatorRef,
    bottomPullLabelRef,
    handleReaderTouchEnd,
    handleReaderTouchMove,
    handleReaderTouchStart,
    resetEdgePull,
    topPullIndicatorRef,
    topPullLabelRef,
  } = useReaderPullNavigation({
    axis: readerPullAxis,
    contentContainerRef,
    isLoading,
    isNextChapterAvailable,
    isPreviousChapterAvailable,
    onNextChapter,
    onPreviousChapter,
    onReaderActivity,
  });
  const {
    measurePageTurnProgress,
    pageTurnProgress,
    previewPageTurnProgress,
    schedulePageTurnProgressUpdate,
  } = useReaderPageTurnProgress({
    chapterParagraphs,
    isEnabled: isPageTurnMode && showReaderUI,
    isLoading,
    readerAppearanceSettings,
    readerRef,
  });

  const handleReaderWheel = (event: WheelEvent<HTMLDivElement>) => {
    if (isPageTurnMode) {
      if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) {
        return;
      }

      if (event.cancelable) {
        event.preventDefault();
      }

      if (event.deltaY > 0) {
        onNextPageTurn();
        schedulePageTurnProgressUpdate(event.currentTarget);
        return;
      }

      onPreviousPageTurn();
      schedulePageTurnProgressUpdate(event.currentTarget);
      return;
    }

    if (!isVerticalScroll || Math.abs(event.deltaY) < Math.abs(event.deltaX)) {
      return;
    }

    if (event.cancelable) {
      event.preventDefault();
    }

    shiftHorizontalReaderScroll(event.currentTarget, event.deltaY);
  };

  useEffect(() => {
    if (!isOpen || !isPageTurnMode) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || isTypingTarget(event.target)) {
        return;
      }

      if (event.key === 'ArrowRight' || event.key === 'PageDown' || event.key === ' ') {
        event.preventDefault();
        onNextPageTurn();
        schedulePageTurnProgressUpdate();
        return;
      }

      if (event.key === 'ArrowLeft' || event.key === 'PageUp') {
        event.preventDefault();
        onPreviousPageTurn();
        schedulePageTurnProgressUpdate();
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, isPageTurnMode, onNextPageTurn, onPreviousPageTurn, schedulePageTurnProgressUpdate]);

  useEffect(() => {
    if (!isOpen || !isPageTurnMode) {
      return;
    }

    let frameId: number | null = null;
    const snapAfterResize = () => {
      if (frameId !== null) {
        window.cancelAnimationFrame(frameId);
      }

      frameId = window.requestAnimationFrame(() => {
        frameId = null;

        if (readerRef.current) {
          snapReaderToCurrentPage(readerRef.current);
        }
      });
    };

    window.addEventListener('resize', snapAfterResize);
    window.visualViewport?.addEventListener('resize', snapAfterResize);

    return () => {
      window.removeEventListener('resize', snapAfterResize);
      window.visualViewport?.removeEventListener('resize', snapAfterResize);

      if (frameId !== null) {
        window.cancelAnimationFrame(frameId);
      }
    };
  }, [isOpen, isPageTurnMode, readerRef]);

  const handlePageTurnPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (!isPageTurnMode || event.pointerType === 'mouse' || isReaderPageTurnTransitioning(event.currentTarget)) {
      return;
    }

    pageTurnPointerDragRef.current = {
      didDrag: false,
      pointerId: event.pointerId,
      startPageIndex: getReaderCurrentPageIndex(event.currentTarget),
      startX: event.clientX,
      startY: event.clientY,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handlePageTurnPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const dragState = pageTurnPointerDragRef.current;

    if (!isPageTurnMode || !dragState || dragState.pointerId !== event.pointerId) {
      return;
    }

    const deltaX = event.clientX - dragState.startX;
    const deltaY = event.clientY - dragState.startY;

    if (!dragState.didDrag && (Math.abs(deltaX) < 8 || Math.abs(deltaX) < Math.abs(deltaY) * 1.2)) {
      return;
    }

    dragState.didDrag = true;
    event.preventDefault();

    if (deltaX === 0) {
      cancelReaderPageTurnDrag(event.currentTarget);
      previewPageTurnProgress(event.currentTarget, dragState.startPageIndex, dragState.startPageIndex, 0);
      return;
    }

    const targetPageIndex = deltaX < 0
      ? dragState.startPageIndex + 1
      : dragState.startPageIndex - 1;

    if (targetPageIndex < 0 || targetPageIndex >= getReaderPageCount(event.currentTarget)) {
      cancelReaderPageTurnDrag(event.currentTarget);
      previewPageTurnProgress(event.currentTarget, dragState.startPageIndex, dragState.startPageIndex, 0);
      return;
    }

    if (dragReaderPageTurn(event.currentTarget, dragState.startPageIndex, targetPageIndex, deltaX)) {
      previewPageTurnProgress(event.currentTarget, dragState.startPageIndex, targetPageIndex, deltaX);
    }
  };

  const handlePageTurnPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const dragState = pageTurnPointerDragRef.current;

    if (!isPageTurnMode || !dragState || dragState.pointerId !== event.pointerId) {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }

      pageTurnPointerDragRef.current = null;
      return;
    }

    if (hasActiveReaderTextSelection(event.currentTarget)) {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }

      pageTurnPointerDragRef.current = null;
      previewPageTurnProgress(event.currentTarget, dragState.startPageIndex, dragState.startPageIndex, 0);
      cancelReaderPageTurnDrag(event.currentTarget);
      return;
    }

    pageTurnPointerDragRef.current = null;

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    if (!dragState.didDrag) {
      return;
    }

    suppressNextPageTurnClickRef.current = true;
    const deltaX = event.clientX - dragState.startX;
    const pageWidth = getReaderPageWidth(event.currentTarget);
    const commitThreshold = Math.min(Math.max(pageWidth * 0.14, 36), 80);

    if (deltaX <= -commitThreshold) {
      if (dragState.startPageIndex >= getReaderPageCount(event.currentTarget) - 1) {
        onNextPageTurn();
        schedulePageTurnProgressUpdate(event.currentTarget);
        return;
      }

      previewPageTurnProgress(event.currentTarget, dragState.startPageIndex, dragState.startPageIndex + 1, -event.currentTarget.clientWidth);
      settleReaderPageTurnDrag(event.currentTarget, true);
      schedulePageTurnProgressUpdate(event.currentTarget);
      return;
    }

    if (deltaX >= commitThreshold) {
      if (dragState.startPageIndex <= 0) {
        onPreviousPageTurn();
        schedulePageTurnProgressUpdate(event.currentTarget);
        return;
      }

      previewPageTurnProgress(event.currentTarget, dragState.startPageIndex, dragState.startPageIndex - 1, event.currentTarget.clientWidth);
      settleReaderPageTurnDrag(event.currentTarget, true);
      schedulePageTurnProgressUpdate(event.currentTarget);
      return;
    }

    previewPageTurnProgress(event.currentTarget, dragState.startPageIndex, dragState.startPageIndex, 0);
    settleReaderPageTurnDrag(event.currentTarget, false);
    schedulePageTurnProgressUpdate(event.currentTarget);
  };

  const handlePageTurnPointerCancel = (event: PointerEvent<HTMLDivElement>) => {
    const dragState = pageTurnPointerDragRef.current;

    if (!isPageTurnMode || !dragState || dragState.pointerId !== event.pointerId) {
      return;
    }

    pageTurnPointerDragRef.current = null;
    suppressNextPageTurnClickRef.current = true;

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    previewPageTurnProgress(event.currentTarget, dragState.startPageIndex, dragState.startPageIndex, 0);
    settleReaderPageTurnDrag(event.currentTarget, false);
    schedulePageTurnProgressUpdate(event.currentTarget);
  };

  const handlePageTurnMouseMove = (event: MouseEvent<HTMLDivElement>) => {
    if (!isPageTurnMode) {
      return;
    }

    const targetElement = document.elementFromPoint(event.clientX, event.clientY);

    if (targetElement?.closest('a, button, input, [role="button"]')) {
      event.currentTarget.style.cursor = 'default';
      return;
    }

    const viewportWidth = window.innerWidth;
    const centerStart = viewportWidth * readerPageTurnSideZoneRatio;
    const centerEnd = viewportWidth * (1 - readerPageTurnSideZoneRatio);

    if (event.clientX >= centerStart && event.clientX <= centerEnd) {
      event.currentTarget.style.cursor = 'default';
      return;
    }

    event.currentTarget.style.cursor = event.clientX > viewportWidth / 2
      ? pageTurnNextCursor
      : pageTurnPreviousCursor;
  };

  const handleReaderViewportClick = (event: MouseEvent<HTMLDivElement>) => {
    if (!isPageTurnMode) {
      return;
    }

    if (hasActiveReaderTextSelection(contentContainerRef.current)) {
      return;
    }

    if (suppressNextPageTurnClickRef.current) {
      suppressNextPageTurnClickRef.current = false;
      return;
    }

    const targetElement = event.target instanceof Element ? event.target : null;

    if (targetElement?.closest('a, button, input, [role="button"]')) {
      return;
    }

    const viewportWidth = window.innerWidth;
    const centerStart = viewportWidth * readerPageTurnSideZoneRatio;
    const centerEnd = viewportWidth * (1 - readerPageTurnSideZoneRatio);

    if (event.clientX >= centerStart && event.clientX <= centerEnd) {
      measurePageTurnProgress(event.currentTarget);
      onShowReaderUI();
    } else if (event.clientX > viewportWidth / 2) {
      onNextPageTurn();
      schedulePageTurnProgressUpdate(event.currentTarget);
    } else {
      onPreviousPageTurn();
      schedulePageTurnProgressUpdate(event.currentTarget);
    }
  };

  const handleReaderViewportMouseMove = (event: MouseEvent<HTMLDivElement>) => {
    handleReaderMouseMove(event);
    handlePageTurnMouseMove(event);
  };

  const goToHorizontalPage = (pageIndex: number) => {
    const readerElement = readerRef.current;

    if (!readerElement || !isPageTurnMode) {
      return;
    }

    scrollReaderToPage(readerElement, pageIndex);
    measurePageTurnProgress(readerElement);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="reader-view"
          ref={readerRef}
          animate={{opacity: 1, y: 0}}
          className={`reader-viewport fixed inset-0 z-[100] ${
            isVerticalPageTurnMode
              ? 'overflow-hidden overscroll-none'
              : isPageTurnMode
              ? 'reader-page-turn-horizontal overflow-x-hidden overflow-y-hidden overscroll-x-none overscroll-y-none'
              : isVerticalScroll
              ? 'reader-scroll-horizontal overflow-x-auto overflow-y-hidden overscroll-x-none overscroll-y-none'
              : 'overflow-y-auto overscroll-y-none'
          } ${
            getReaderSurfaceClassName(readerAppearanceSettings.backgroundColor)
          }`}
          exit={{opacity: 0, y: '100%'}}
          initial={{opacity: 0, y: '100%'}}
          onClick={handleReaderViewportClick}
          onMouseLeave={handleReaderMouseLeave}
          onMouseMove={handleReaderViewportMouseMove}
          onPointerCancel={handlePageTurnPointerCancel}
          onPointerDown={handlePageTurnPointerDown}
          onPointerMove={handlePageTurnPointerMove}
          onPointerUp={handlePageTurnPointerUp}
          onScroll={onReaderScroll}
          onWheel={handleReaderWheel}
          onTouchCancel={hasPageTurnMode ? undefined : () => resetEdgePull(true)}
          onTouchEnd={hasPageTurnMode ? undefined : handleReaderTouchEnd}
          onTouchMove={hasPageTurnMode ? undefined : handleReaderTouchMove}
          onTouchStart={hasPageTurnMode ? undefined : handleReaderTouchStart}
          transition={{type: 'spring', damping: 25, stiffness: 200}}
        >
          <AnimatePresence>
            {showReaderUI && (
              <motion.div
                animate={{y: 0}}
                className="fixed left-0 right-0 top-0 z-50 flex items-center justify-between border-b border-border-subtle bg-surface/95 px-6 py-4 shadow-sm backdrop-blur-sm md:hidden"
                exit={{y: '-100%'}}
                initial={{y: '-100%'}}
                transition={{duration: 0.2}}
              >
                <button
                  className="shrink-0 rounded-full p-2 text-fg-secondary transition-colors hover:bg-surface-muted hover:text-fg-primary"
                  onClick={onCloseReader}
                  type="button"
                >
                  <ArrowLeft className="h-5 w-5" />
                </button>

                <div className="min-w-0 flex-1 px-4 text-center">
                  <div className="reader-mobile-book-title text-xs font-semibold uppercase tracking-wider text-fg-tertiary">
                    {readerTitle}
                  </div>
                  <div className="reader-mobile-chapter-title mt-0.5 text-sm font-bold text-fg-primary">{chapterTitle}</div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <button
                    className="rounded-full p-2 text-fg-secondary transition-colors hover:bg-surface-muted hover:text-fg-primary"
                    onClick={onOpenToc}
                    type="button"
                  >
                    <List className="h-5 w-5" />
                  </button>
                  <button
                    className="rounded-full p-2 text-fg-secondary transition-colors hover:bg-surface-muted hover:text-fg-primary"
                    onClick={onOpenSettings}
                    type="button"
                  >
                    <Settings className="h-5 w-5" />
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <AnimatePresence>
            {showReaderUI && isPageTurnMode && !isLoading && !error && (
              <motion.div
                animate={{opacity: 1, y: 0}}
                exit={{opacity: 0, y: 12}}
                initial={{opacity: 0, y: 12}}
                transition={{duration: 0.2}}
              >
                <ReaderPageTurnProgressIndicator
                  currentPage={pageTurnProgress.currentPage}
                  onPageChange={goToHorizontalPage}
                  pageCount={pageTurnProgress.pageCount}
                  pageProgress={pageTurnProgress.pageProgress}
                />
              </motion.div>
            )}
          </AnimatePresence>

          {!isVerticalPageTurnMode && (
            <ReaderPreviousPullIndicator
              axis={readerPullAxis}
              indicatorRef={topPullIndicatorRef}
              labelRef={topPullLabelRef}
            />
          )}

          <motion.div
            animate={{opacity: 1}}
            className="fixed inset-y-0 right-0 z-50 hidden md:flex items-end pb-24"
            exit={{opacity: 0}}
            initial={{opacity: 0}}
            transition={{duration: 0.2}}
          >
            <div className="relative flex h-full items-end">
              <div
                className={`relative flex flex-col gap-3 py-4 transition-all duration-300 ease-out ${
                  desktopSidebarState === 'full'
                    ? '-translate-x-4 opacity-100'
                    : desktopSidebarState === 'peek'
                      ? 'translate-x-[calc(100%-20px)] opacity-75'
                      : 'translate-x-[calc(100%-4px)] opacity-30'
                }`}
              >
                {[
                  {label: messages.common.back, icon: ArrowLeft, action: onCloseReader},
                  {label: messages.reader.readingSettings, icon: Settings, action: onOpenSettings},
                  {label: messages.reader.tableOfContents, icon: List, action: onOpenToc},
                ].map(({label, icon: Icon, action}) => (
                  <button
                    key={label}
                    className="flex h-14 w-14 items-center justify-center rounded-2xl border border-border-subtle bg-surface text-fg-secondary shadow-lg transition-colors hover:text-accent"
                    onClick={action}
                    title={label}
                    type="button"
                  >
                    <Icon className="h-6 w-6" />
                  </button>
                ))}
              </div>
            </div>
          </motion.div>

          {isVerticalPageTurnMode && !isLoading && !error ? (
            <ReaderVerticalPageTurn
              chapterParagraphs={chapterParagraphs}
              chapterTitle={chapterTitle}
              contentContainerRef={contentContainerRef}
              isNextChapterAvailable={isNextChapterAvailable}
              isPreviousChapterAvailable={isPreviousChapterAvailable}
              onNextChapter={onNextChapter}
              onPreviousChapter={onPreviousChapter}
              onReaderLinkClick={onReaderLinkClick}
              onReaderProgressChange={onReaderProgressChange}
              onShowReaderUI={onShowReaderUI}
              pagePosition={verticalPagePosition}
              readerAppearanceSettings={readerAppearanceSettings}
              readerRef={readerRef}
              showReaderUI={showReaderUI}
            />
          ) : (
            <div
              ref={contentContainerRef}
              className={`reader-content-container relative mx-auto min-h-[100dvh] will-change-transform ${
                isPageTurnMode ? '' : 'cursor-pointer'
              }`}
              onClick={(event) => {
                if (hasActiveReaderTextSelection(event.currentTarget)) {
                  return;
                }

                if (isPageTurnMode) {
                  return;
                }

                onShowReaderUI();
              }}
              style={{
                ...getReaderContentContainerStyle(readerAppearanceSettings),
                cursor: isPageTurnMode ? 'inherit' : undefined,
              }}
            >
              {!isVerticalScroll && !isPageTurnMode && (
              <div className="mb-16 hidden items-center justify-between gap-6 md:flex">
                <button
                  className="group flex items-center gap-2 text-sm font-semibold text-fg-secondary transition-colors hover:text-fg-primary"
                  onClick={(event) => {
                    event.stopPropagation();
                    onCloseReader();
                  }}
                  type="button"
                >
                  <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-1" />
                  {messages.common.back}
                </button>

                <button
                  className="group flex items-center gap-2 rounded-full px-2 py-3.5 text-sm font-medium text-fg-secondary transition-colors hover:text-fg-primary disabled:cursor-not-allowed disabled:opacity-40 sm:px-6"
                  disabled={!isPreviousChapterAvailable || isLoading}
                  onClick={(event) => {
                    event.stopPropagation();
                    onPreviousChapter();
                  }}
                  type="button"
                >
                  <ChevronUp className="h-4 w-4 transition-transform group-hover:-translate-y-1" />
                  {messages.reader.previous}
                </button>
              </div>
              )}

              {isLoading ? (
              <div className="rounded-3xl border border-border-subtle bg-surface px-6 py-12 text-center text-fg-secondary shadow-sm">
                {messages.reader.loading}
              </div>
              ) : error ? (
              <div className="space-y-4 rounded-3xl border border-danger-border bg-danger-soft px-6 py-8 text-center">
                <p className="text-sm text-danger">{error}</p>
                <button
                  className="rounded-full bg-surface px-5 py-2.5 text-sm font-semibold text-fg-primary shadow-sm"
                  onClick={(event) => {
                    event.stopPropagation();
                    onRetry();
                  }}
                  type="button"
                >
                  {messages.common.retry}
                </button>
              </div>
              ) : (
              <ReaderParagraphs
                afterContent={isVerticalScroll
                  ? renderVerticalChapterNavigation({
                    direction: 'next',
                    disabled: !isNextChapterAvailable || isLoading,
                    onNavigate: onNextChapter,
                  })
                  : undefined}
                beforeContent={isVerticalScroll
                  ? renderVerticalChapterNavigation({
                    direction: 'previous',
                    disabled: !isPreviousChapterAvailable || isLoading,
                    onNavigate: onPreviousChapter,
                  })
                  : undefined}
                chapterParagraphs={chapterParagraphs}
                chapterTitle={chapterTitle}
                onReaderLinkClick={onReaderLinkClick}
                readerAppearanceSettings={readerAppearanceSettings}
              />
              )}

              {!isVerticalScroll && !isPageTurnMode && (
              <div className="mt-16 hidden items-center justify-center border-t border-border-subtle pb-12 pt-12 md:flex">
                <button
                  className="group flex items-center gap-2 rounded-full border border-border-subtle bg-surface px-6 py-3.5 text-sm font-bold text-fg-primary shadow-sm transition-all hover:border-accent hover:text-accent disabled:cursor-not-allowed disabled:opacity-40 sm:px-8"
                  disabled={!isNextChapterAvailable || isLoading}
                  onClick={(event) => {
                    event.stopPropagation();
                    onNextChapter();
                  }}
                  type="button"
                >
                  {messages.reader.nextChapter}
                  <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </button>
              </div>
              )}

              {!isVerticalScroll && !isPageTurnMode && (
              <ReaderNextPullIndicator
                axis={readerPullAxis}
                indicatorRef={bottomPullIndicatorRef}
                labelRef={bottomPullLabelRef}
              />
              )}
            </div>
          )}

          {isVerticalScroll && !isVerticalPageTurnMode && (
            <ReaderNextPullIndicator
              axis={readerPullAxis}
              indicatorRef={bottomPullIndicatorRef}
              labelRef={bottomPullLabelRef}
            />
          )}

          <ReaderSelectionContextMenu
            bookId={activeBook?.id}
            contentContainerRef={contentContainerRef}
            isEnabled={!isLoading && !error}
            readerRef={readerRef}
          />

          <ReaderTocDrawer
            chapters={chapters}
            isOpen={isTocOpen}
            onClose={onCloseToc}
            onSelectChapter={onSelectChapter}
          />

          <ReaderSettingsSheet
            isOpen={isSettingsOpen}
            onClose={onCloseSettings}
            onResetSettings={onResetReaderAppearanceSettings}
            onUpdateSetting={onUpdateReaderAppearanceSetting}
            settings={readerAppearanceSettings}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function isTypingTarget(target: EventTarget | null) {
  return target instanceof HTMLElement &&
    (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
}

const pageTurnPreviousCursor = 'url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'24\' height=\'24\' viewBox=\'0 0 24 24\'%3E%3Cpath d=\'M14 6l-6 6 6 6\' fill=\'none\' stroke=\'black\' stroke-width=\'2.5\' stroke-linecap=\'round\' stroke-linejoin=\'round\'/%3E%3C/svg%3E") 12 12, w-resize';
const pageTurnNextCursor = 'url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'24\' height=\'24\' viewBox=\'0 0 24 24\'%3E%3Cpath d=\'M10 6l6 6-6 6\' fill=\'none\' stroke=\'black\' stroke-width=\'2.5\' stroke-linecap=\'round\' stroke-linejoin=\'round\'/%3E%3C/svg%3E") 12 12, e-resize';
const readerPageTurnSideZoneRatio = 0.35;

function renderVerticalChapterNavigation({
  direction,
  disabled,
  onNavigate,
}: {
  direction: 'next' | 'previous';
  disabled: boolean;
  onNavigate: () => void;
}) {
  const isNext = direction === 'next';
  const Icon = isNext ? ChevronLeft : ChevronRight;
  const label = isNext ? messages.reader.nextChapter : messages.reader.previous;

  return (
    <div
      className="hidden h-full min-h-[28rem] w-44 items-center justify-center px-6 align-top sm:w-56 md:inline-flex"
      style={{
        textOrientation: 'mixed',
        writingMode: 'horizontal-tb',
      }}
    >
      <button
        className="group flex items-center gap-2 rounded-full border border-border-subtle bg-surface px-5 py-3 text-sm font-bold text-fg-primary shadow-sm transition-all hover:border-accent hover:text-accent disabled:cursor-not-allowed disabled:opacity-40"
        disabled={disabled}
        onClick={(event) => {
          event.stopPropagation();
          onNavigate();
        }}
        type="button"
      >
        {isNext && <Icon className="h-4 w-4 transition-transform group-hover:-translate-x-1" />}
        {label}
        {!isNext && <Icon className="h-4 w-4 transition-transform group-hover:translate-x-1" />}
      </button>
    </div>
  );
}
