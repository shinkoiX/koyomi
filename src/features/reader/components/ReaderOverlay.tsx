import {useEffect, useRef, type PointerEvent, type RefObject, type UIEvent, type WheelEvent} from 'react';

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
import {snapReaderToCurrentPage} from '@/features/reader/models/readerPageTurn';
import {hasActiveReaderTextSelection} from '@/features/reader/models/textSelection';

import {ReaderParagraphs} from './ReaderParagraphs';
import {ReaderNextPullIndicator, ReaderPreviousPullIndicator} from './ReaderPullIndicators';
import {ReaderSelectionContextMenu} from './ReaderSelectionContextMenu';
import {ReaderSettingsSheet} from './ReaderSettingsSheet';
import {ReaderTocDrawer} from './ReaderTocDrawer';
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
  onReaderLinkClick: (input: {chapterId: string; fragmentId: string | null}) => void;
  onResetReaderAppearanceSettings: () => void;
  onRetry: () => void;
  onSelectChapter: (chapterId: string) => void;
  onShowReaderUI: () => void;
  onUpdateReaderAppearanceSetting: <K extends ReaderAppearanceSettingKey>(
    key: K,
    value: ReaderAppearanceSettings[K],
  ) => void;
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
  onReaderLinkClick,
  onResetReaderAppearanceSettings,
  onRetry,
  onSelectChapter,
  onShowReaderUI,
  onUpdateReaderAppearanceSetting,
}: ReaderOverlayProps) {
  const readerTitle = activeBook?.title ?? messages.header.brand;
  const isVerticalScroll = isVerticalScrollReader(readerAppearanceSettings);
  const readerPullAxis = isVerticalScroll ? 'horizontal' : 'vertical';
  const contentContainerRef = useRef<HTMLDivElement | null>(null);
  const pageTurnPointerStartRef = useRef<{x: number; y: number} | null>(null);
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
        return;
      }

      onPreviousPageTurn();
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
        return;
      }

      if (event.key === 'ArrowLeft' || event.key === 'PageUp') {
        event.preventDefault();
        onPreviousPageTurn();
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, isPageTurnMode, onNextPageTurn, onPreviousPageTurn]);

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
    if (!isPageTurnMode || event.pointerType === 'mouse') {
      return;
    }

    pageTurnPointerStartRef.current = {x: event.clientX, y: event.clientY};
  };

  const handlePageTurnPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    if (!isPageTurnMode || !pageTurnPointerStartRef.current || hasActiveReaderTextSelection(event.currentTarget)) {
      pageTurnPointerStartRef.current = null;
      return;
    }

    const deltaX = event.clientX - pageTurnPointerStartRef.current.x;
    const deltaY = event.clientY - pageTurnPointerStartRef.current.y;
    pageTurnPointerStartRef.current = null;

    if (Math.abs(deltaX) < 48 || Math.abs(deltaX) < Math.abs(deltaY) * 1.4) {
      return;
    }

    if (deltaX < 0) {
      suppressNextPageTurnClickRef.current = true;
      onNextPageTurn();
      return;
    }

    suppressNextPageTurnClickRef.current = true;
    onPreviousPageTurn();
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
              ? 'reader-page-turn-horizontal overflow-x-hidden overflow-y-hidden overscroll-x-none overscroll-y-none'
              : isVerticalScroll
              ? 'reader-scroll-horizontal overflow-x-auto overflow-y-hidden overscroll-x-none overscroll-y-none'
              : 'overflow-y-auto overscroll-y-none'
          } ${
            getReaderSurfaceClassName(readerAppearanceSettings.backgroundColor)
          }`}
          exit={{opacity: 0, y: '100%'}}
          initial={{opacity: 0, y: '100%'}}
          onMouseLeave={handleReaderMouseLeave}
          onMouseMove={handleReaderMouseMove}
          onPointerDown={handlePageTurnPointerDown}
          onPointerUp={handlePageTurnPointerUp}
          onScroll={onReaderScroll}
          onWheel={handleReaderWheel}
          onTouchCancel={isPageTurnMode ? undefined : () => resetEdgePull(true)}
          onTouchEnd={isPageTurnMode ? undefined : handleReaderTouchEnd}
          onTouchMove={isPageTurnMode ? undefined : handleReaderTouchMove}
          onTouchStart={isPageTurnMode ? undefined : handleReaderTouchStart}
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

          <ReaderPreviousPullIndicator
            axis={readerPullAxis}
            indicatorRef={topPullIndicatorRef}
            labelRef={topPullLabelRef}
          />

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

          <div
            ref={contentContainerRef}
            className="reader-content-container relative mx-auto min-h-[100dvh] cursor-pointer will-change-transform"
            onClick={(event) => {
              if (hasActiveReaderTextSelection(event.currentTarget)) {
                return;
              }

              if (isPageTurnMode) {
                if (suppressNextPageTurnClickRef.current) {
                  suppressNextPageTurnClickRef.current = false;
                  return;
                }

                const targetElement = event.target instanceof Element ? event.target : null;

                if (targetElement?.closest('a, button, [role="button"]')) {
                  return;
                }

                const viewportWidth = window.innerWidth;
                const centerStart = viewportWidth * 0.42;
                const centerEnd = viewportWidth * 0.58;

                if (event.clientX >= centerStart && event.clientX <= centerEnd) {
                  onShowReaderUI();
                } else if (event.clientX > viewportWidth / 2) {
                  onNextPageTurn();
                } else {
                  onPreviousPageTurn();
                }

                return;
              }

              onShowReaderUI();
            }}
            style={getReaderContentContainerStyle(readerAppearanceSettings)}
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

          {isVerticalScroll && (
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
