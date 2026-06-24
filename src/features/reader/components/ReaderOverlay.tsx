import {useRef, type MouseEvent, type RefObject, type UIEvent, type WheelEvent} from 'react';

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
import type {CachedChapterEntry} from '@/features/reader/models/readerChapterCache';
import type {ReaderPagePosition} from '@/features/reader/models/readerPageFlow';
import {isVerticalScrollReader, shiftHorizontalReaderScroll} from '@/features/reader/models/readerScrollAxis';
import {hasActiveReaderTextSelection} from '@/features/reader/models/textSelection';

import {ReaderHorizontalPageTurn} from './ReaderHorizontalPageTurn';
import {ReaderParagraphs} from './ReaderParagraphs';
import {ReaderNextPullIndicator, ReaderPreviousPullIndicator} from './ReaderPullIndicators';
import {ReaderSelectionContextMenu} from './ReaderSelectionContextMenu';
import {ReaderSettingsSheet} from './ReaderSettingsSheet';
import {ReaderTocDrawer} from './ReaderTocDrawer';
import {ReaderVerticalPageTurn} from './ReaderVerticalPageTurn';
import {useReaderPullNavigation} from './readerPullNavigation';
import {useReaderDesktopSidebar} from './useReaderDesktopSidebar';

interface ReaderOverlayProps {
  activeBook: SelectableBook | null;
  bookId: string;
  chapterCacheVersion: number;
  chapterId: string;
  chapterParagraphs: string[];
  chapterTitle: string;
  chapters: TocChapter[];
  error: string | null;
  getCachedChapterEntry: (chapterId: string) => CachedChapterEntry | null;
  horizontalPagePosition: ReaderPagePosition;
  isOpen: boolean;
  isLoading: boolean;
  isPageTurnMode: boolean;
  isRestoringProgress: boolean;
  isVerticalPageTurnMode: boolean;
  isSettingsOpen: boolean;
  isTocOpen: boolean;
  isNextChapterAvailable: boolean;
  isPreviousChapterAvailable: boolean;
  nextChapterId: string | null;
  readerRef: RefObject<HTMLDivElement | null>;
  readerAppearanceSettings: ReaderAppearanceSettings;
  previousChapterId: string | null;
  showReaderUI: boolean;
  onReaderActivity: () => void;
  onCloseReader: () => void;
  onCloseSettings: () => void;
  onCloseToc: () => void;
  onNextChapter: () => void;
  onOpenSettings: () => void;
  onOpenToc: () => void;
  onPreviousChapter: () => void;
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
  verticalPagePosition: ReaderPagePosition;
}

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
  readerAppearanceSettings,
  previousChapterId,
  showReaderUI,
  onReaderActivity,
  onCloseReader,
  onCloseSettings,
  onCloseToc,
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
  onShowReaderUI,
  onUpdateReaderAppearanceSetting,
  verticalPagePosition,
}: ReaderOverlayProps) {
  const readerTitle = activeBook?.title ?? messages.header.brand;
  const isVerticalScroll = isVerticalScrollReader(readerAppearanceSettings);
  const hasPageTurnMode = isPageTurnMode || isVerticalPageTurnMode;
  const readerPullAxis = isVerticalScroll ? 'horizontal' : 'vertical';
  const contentContainerRef = useRef<HTMLDivElement | null>(null);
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
          animate={{opacity: 1, y: 0}}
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
          exit={{opacity: 0, y: '100%'}}
          initial={{opacity: 0, y: '100%'}}
          onMouseLeave={handleReaderMouseLeave}
          onMouseMove={handleReaderViewportMouseMove}
          onScroll={onReaderScroll}
          onWheel={hasPageTurnMode ? undefined : handleReaderWheel}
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

          {!hasPageTurnMode && (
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
            />
          ) : (
            <div
              ref={contentContainerRef}
              className="reader-content-container relative mx-auto min-h-[100dvh] cursor-pointer will-change-transform"
              onClick={(event) => {
                if (hasActiveReaderTextSelection(event.currentTarget)) {
                  return;
                }

                onShowReaderUI();
              }}
              style={getReaderContentContainerStyle(readerAppearanceSettings)}
            >
              {!isVerticalScroll && !hasPageTurnMode && (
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

              {!isVerticalScroll && !hasPageTurnMode && (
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

              {!isVerticalScroll && !hasPageTurnMode && (
              <ReaderNextPullIndicator
                axis={readerPullAxis}
                indicatorRef={bottomPullIndicatorRef}
                labelRef={bottomPullLabelRef}
              />
              )}
            </div>
          )}

          {isVerticalScroll && !hasPageTurnMode && (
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
