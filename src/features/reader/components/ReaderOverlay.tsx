import {useEffect, useRef, type MouseEvent, type WheelEvent} from 'react';

import {ArrowLeft, ChevronLeft, ChevronRight, ChevronUp, List, Settings} from 'lucide-react';
import {AnimatePresence, motion} from 'motion/react';

import {useStandaloneDisplayMode} from '@/app/pwa/useStandaloneDisplayMode';
import {messages} from '@/i18n';
import {
  getReaderContentContainerStyle,
  getReaderSurfaceClassName,
} from '@/features/reader/models/readerAppearanceSettings';
import {isVerticalScrollReader, shiftHorizontalReaderScroll} from '@/features/reader/models/readerScrollAxis';
import {hasAnyActiveReaderTextSelection} from '@/features/reader/models/textSelection';

import {ReaderHorizontalPageTurn} from './ReaderHorizontalPageTurn';
import {ReaderParagraphs} from './ReaderParagraphs';
import {ReaderNextPullIndicator, ReaderPreviousPullIndicator} from './ReaderPullIndicators';
import {ReaderSelectionContextMenu} from './ReaderSelectionContextMenu';
import {ReaderTouchSelectionOverlay} from './ReaderTouchSelectionOverlay';
import {ReaderSettingsSheet} from './ReaderSettingsSheet';
import {ReaderTocDrawer} from './ReaderTocDrawer';
import {ReaderVerticalPageTurn} from './ReaderVerticalPageTurn';
import type {ReaderOverlayProps} from './ReaderOverlayTypes';
import {exitReaderFullscreen, handleReaderCenterDoubleClick} from './readerFullscreen';
import {useReaderPullNavigation} from './readerPullNavigation';
import {useReaderDesktopSidebar} from './useReaderDesktopSidebar';
import {useReaderTouchSelection} from './useReaderTouchSelection';
import '../reader.css';

export function ReaderOverlay({
  activeBook,
  bookId,
  chapterCacheVersion,
  chapterId,
  chapterParagraphs,
  chapterTitle,
  chapters,
  error,
  getCachedChapterEntry,
  hasToc = true,
  horizontalPagePosition,
  isOpen,
  isLoading,
  isPageTurnMode,
  isRestoringProgress,
  isVerticalPageTurnMode,
  isSettingsOpen,
  isTocOpen,
  isNextChapterAvailable,
  isPreviousChapterAvailable,
  nextChapterId,
  readerRef,
  readerAppearanceEditorSettings,
  readerAppearanceScope,
  readerAppearanceSettings,
  previousChapterId,
  showReaderUI,
  showReaderAppearanceScopeSelector = true,
  onReaderActivity,
  onCloseReader,
  onCloseSettings,
  onCloseToc,
  onBookEnd,
  onBookStart,
  onNextChapter,
  onOpenSettings,
  onOpenToc,
  onPreviousChapter,
  onReaderScroll,
  onReaderProgressChange,
  onReaderLinkClick,
  onResetReaderAppearanceSettings,
  onRetry,
  onSelectChapter,
  onSelectVolume,
  onShowReaderUI,
  onUpdateReaderAppearanceScope,
  onUpdateReaderAppearanceSetting,
  verticalPagePosition,
  volumes = [],
}: ReaderOverlayProps) {
  const isStandaloneDisplayMode = useStandaloneDisplayMode();
  const readerTitle = activeBook?.title ?? messages.header.brand;
  const directoryLabel = !hasToc && volumes.length > 1
    ? messages.reader.volumes
    : messages.reader.tableOfContents;
  const isVerticalScroll = isVerticalScrollReader(readerAppearanceSettings);
  const hasPageTurnMode = isPageTurnMode || isVerticalPageTurnMode;
  const readerPullAxis = isVerticalScroll ? 'horizontal' : 'vertical';
  const contentContainerRef = useRef<HTMLDivElement | null>(null);
  const touchSelection = useReaderTouchSelection({
    chapterId,
    contentContainerRef,
    isEnabled: isOpen && !isLoading && !error,
    layoutKey: JSON.stringify(readerAppearanceSettings),
    readerRef,
  });
  const {
    desktopSidebarState,
    handleReaderMouseLeave,
    handleReaderMouseMove,
  } = useReaderDesktopSidebar(showReaderUI, onReaderActivity);
  const {
    bottomPullIndicatorRef,
    handleReaderTouchEnd,
    handleReaderTouchStart,
    resetEdgePull,
    topPullIndicatorRef,
  } = useReaderPullNavigation({
    axis: readerPullAxis,
    contentRef: contentContainerRef,
    viewportRef: readerRef,
    isEnabled: isOpen && !hasPageTurnMode,
    isLoading,
    hasNextBook: !!onBookEnd,
    hasPreviousBook: !!onBookStart,
    isNextChapterAvailable: isNextChapterAvailable || !!onBookEnd,
    isPreviousChapterAvailable: isPreviousChapterAvailable || !!onBookStart,
    onNextChapter: onBookEnd ?? onNextChapter,
    onPreviousChapter: onBookStart ?? onPreviousChapter,
    onReaderActivity,
  });

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const readerElement = readerRef.current;

    return () => {
      exitReaderFullscreen(readerElement);
    };
  }, [isOpen, readerRef]);

  const handleReaderWheel = (event: WheelEvent<HTMLDivElement>) => {
    if (!isVerticalScroll || Math.abs(event.deltaY) < Math.abs(event.deltaX)) {
      return;
    }

    if (event.cancelable) {
      event.preventDefault();
    }

    shiftHorizontalReaderScroll(event.currentTarget, event.deltaY);
  };

  const handleReaderViewportMouseMove = (event: MouseEvent<HTMLDivElement>) => {
    handleReaderMouseMove(event);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="reader-view"
          ref={readerRef}
          animate={{opacity: 1}}
          className={`reader-viewport fixed inset-0 z-[100] ${
            isPageTurnMode
              ? 'reader-horizontal-page-turn overflow-hidden overscroll-none'
              : isVerticalPageTurnMode
              ? 'reader-vertical-page-turn overflow-hidden overscroll-none'
              : isVerticalScroll
              ? 'reader-scroll-horizontal overflow-x-auto overflow-y-hidden overscroll-x-none overscroll-y-none'
              : 'overflow-y-auto overscroll-y-none'
          } ${
            getReaderSurfaceClassName(readerAppearanceSettings.backgroundColor)
          }`}
          exit={{opacity: 0}}
          initial={{opacity: 0}}
          onMouseLeave={handleReaderMouseLeave}
          onMouseMove={handleReaderViewportMouseMove}
          onScroll={onReaderScroll}
          onWheel={hasPageTurnMode ? undefined : handleReaderWheel}
          onTouchCancel={hasPageTurnMode ? undefined : () => resetEdgePull(true)}
          onTouchEnd={hasPageTurnMode ? undefined : handleReaderTouchEnd}
          onTouchStart={hasPageTurnMode ? undefined : handleReaderTouchStart}
          transition={{duration: 0.15}}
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

          {!hasPageTurnMode && (
            <>
              <ReaderPreviousPullIndicator axis={readerPullAxis} indicatorRef={topPullIndicatorRef} />
              <ReaderNextPullIndicator axis={readerPullAxis} indicatorRef={bottomPullIndicatorRef} />
            </>
          )}

          <motion.div
            animate={{opacity: 1}}
            className="pointer-events-none fixed inset-y-0 right-0 z-50 hidden items-end pb-24 md:flex"
            exit={{opacity: 0}}
            initial={{opacity: 0}}
            transition={{duration: 0.2}}
          >
            <div className="relative flex h-full items-end">
              <div
                className={`relative flex flex-col gap-3 py-4 transition-all duration-300 ease-out ${
                  desktopSidebarState === 'full'
                    ? 'pointer-events-auto -translate-x-4 opacity-100'
                    : desktopSidebarState === 'peek'
                      ? 'pointer-events-auto translate-x-[calc(100%-20px)] opacity-75'
                      : 'pointer-events-none translate-x-full opacity-0'
                }`}
              >
                {[
                  {label: messages.common.back, icon: ArrowLeft, action: onCloseReader},
                  {label: messages.reader.readingSettings, icon: Settings, action: onOpenSettings},
                  {label: directoryLabel, icon: List, action: onOpenToc},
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

          {isPageTurnMode && !isLoading && !error ? (
            <ReaderHorizontalPageTurn
              bookId={bookId}
              chapterCacheVersion={chapterCacheVersion}
              chapterId={chapterId}
              chapterParagraphs={chapterParagraphs}
              chapterTitle={chapterTitle}
              contentContainerRef={contentContainerRef}
              getCachedChapterEntry={getCachedChapterEntry}
              isNextChapterAvailable={isNextChapterAvailable}
              isPreviousChapterAvailable={isPreviousChapterAvailable}
              isRestoringProgress={isRestoringProgress}
              nextChapterId={nextChapterId}
              onBookEnd={onBookEnd}
              onBookStart={onBookStart}
              onNextChapter={onNextChapter}
              onPreviousChapter={onPreviousChapter}
              onReaderActivity={onReaderActivity}
              onReaderLinkClick={onReaderLinkClick}
              onReaderProgressChange={onReaderProgressChange}
              onShowReaderUI={onShowReaderUI}
              pagePosition={horizontalPagePosition}
              previousChapterId={previousChapterId}
              readerAppearanceSettings={readerAppearanceSettings}
              readerRef={readerRef}
              showReaderUI={showReaderUI}
              touchSelection={touchSelection}
            />
          ) : isVerticalPageTurnMode && !isLoading && !error ? (
            <ReaderVerticalPageTurn
              bookId={bookId}
              chapterCacheVersion={chapterCacheVersion}
              chapterId={chapterId}
              chapterParagraphs={chapterParagraphs}
              chapterTitle={chapterTitle}
              contentContainerRef={contentContainerRef}
              getCachedChapterEntry={getCachedChapterEntry}
              isNextChapterAvailable={isNextChapterAvailable}
              isPreviousChapterAvailable={isPreviousChapterAvailable}
              isRestoringProgress={isRestoringProgress}
              nextChapterId={nextChapterId}
              onBookEnd={onBookEnd}
              onBookStart={onBookStart}
              onNextChapter={onNextChapter}
              onPreviousChapter={onPreviousChapter}
              onReaderActivity={onReaderActivity}
              onReaderLinkClick={onReaderLinkClick}
              onReaderProgressChange={onReaderProgressChange}
              onShowReaderUI={onShowReaderUI}
              pagePosition={verticalPagePosition}
              previousChapterId={previousChapterId}
              readerAppearanceSettings={readerAppearanceSettings}
              readerRef={readerRef}
              showReaderUI={showReaderUI}
              touchSelection={touchSelection}
            />
          ) : (
            <div
              ref={contentContainerRef}
              className="reader-content-container relative mx-auto min-h-[100dvh] cursor-pointer"
              onClick={(event) => {
                if (hasAnyActiveReaderTextSelection(event.currentTarget)) {
                  return;
                }

                onShowReaderUI();
              }}
              onDoubleClick={(event) => {
                handleReaderCenterDoubleClick(
                  event,
                  readerAppearanceSettings.doubleClickFullscreenMode,
                  readerRef.current,
                );
              }}
              style={getReaderContentContainerStyle(readerAppearanceSettings)}
            >
              {!isVerticalScroll && !hasPageTurnMode && (
              <div className={`reader-scroll-actions mb-16 items-center justify-between gap-6 ${onBookStart ? 'flex' : 'hidden md:flex'}`}>
                <button
                  className="group hidden items-center gap-2 text-sm font-semibold text-fg-secondary transition-colors hover:text-fg-primary md:flex"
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
                  disabled={(!isPreviousChapterAvailable && !onBookStart) || isLoading}
                  onClick={(event) => {
                    event.stopPropagation();
                    (onBookStart ?? onPreviousChapter)();
                  }}
                  type="button"
                >
                  <ChevronUp className="h-4 w-4 transition-transform group-hover:-translate-y-1" />
                  {onBookStart ? messages.reader.previousBook : messages.reader.previous}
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
                    disabled: (!isNextChapterAvailable && !onBookEnd) || isLoading,
                    nextBook: !!onBookEnd,
                    onNavigate: onBookEnd ?? onNextChapter,
                  })
                  : undefined}
                beforeContent={isVerticalScroll
                  ? renderVerticalChapterNavigation({
                    direction: 'previous',
                    disabled: (!isPreviousChapterAvailable && !onBookStart) || isLoading,
                    previousBook: !!onBookStart,
                    onNavigate: onBookStart ?? onPreviousChapter,
                  })
                  : undefined}
                chapterParagraphs={chapterParagraphs}
                chapterTitle={chapterTitle}
                onReaderLinkClick={onReaderLinkClick}
                readerAppearanceSettings={readerAppearanceSettings}
              />
              )}

              {!isVerticalScroll && !hasPageTurnMode && (
              <div className={`mt-16 items-center justify-center border-t border-border-subtle pb-12 pt-12 ${onBookEnd ? 'flex' : 'hidden md:flex'}`}>
                <button
                  className="group flex items-center gap-2 rounded-full border border-border-subtle bg-surface px-6 py-3.5 text-sm font-bold text-fg-primary shadow-sm transition-all hover:border-accent hover:text-accent disabled:cursor-not-allowed disabled:opacity-40 sm:px-8"
                  disabled={(!isNextChapterAvailable && !onBookEnd) || isLoading}
                  onClick={(event) => {
                    event.stopPropagation();
                    (onBookEnd ?? onNextChapter)();
                  }}
                  type="button"
                >
                  {onBookEnd ? messages.reader.nextBook : messages.reader.nextChapter}
                  <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </button>
              </div>
              )}
            </div>
          )}

          <ReaderSelectionContextMenu
            bookId={activeBook?.id}
            contentContainerRef={contentContainerRef}
            isEnabled={!isLoading && !error}
            isTopChromeVisible={showReaderUI}
            readerRef={readerRef}
            touchSelection={touchSelection}
          />
          <ReaderTouchSelectionOverlay selection={touchSelection} />

          <ReaderTocDrawer
            chapters={chapters}
            hasToc={hasToc}
            isOpen={isTocOpen}
            onClose={onCloseToc}
            onSelectChapter={onSelectChapter}
            onSelectVolume={onSelectVolume}
            volumes={volumes}
          />

            <ReaderSettingsSheet
              isOpen={isSettingsOpen}
              onClose={onCloseSettings}
              onResetSettings={onResetReaderAppearanceSettings}
              onUpdateScope={onUpdateReaderAppearanceScope}
              onUpdateSetting={onUpdateReaderAppearanceSetting}
              scope={readerAppearanceScope}
              settings={readerAppearanceEditorSettings}
              showScopeSelector={showReaderAppearanceScopeSelector}
              showDoubleClickFullscreenSetting={!isStandaloneDisplayMode}
            />
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function renderVerticalChapterNavigation({
  nextBook,
  previousBook,
  direction,
  disabled,
  onNavigate,
}: {
  nextBook?: boolean;
  previousBook?: boolean;
  direction: 'next' | 'previous';
  disabled: boolean;
  onNavigate: () => void;
}) {
  const isNext = direction === 'next';
  const Icon = isNext ? ChevronLeft : ChevronRight;
  const label = nextBook
    ? messages.reader.nextBook
    : previousBook
      ? messages.reader.previousBook
      : isNext
        ? messages.reader.nextChapter
        : messages.reader.previous;

  return (
    <div
      className={`h-full min-h-[28rem] w-44 items-center justify-center px-6 align-top sm:w-56 ${nextBook || previousBook ? 'inline-flex' : 'hidden md:inline-flex'}`}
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
