import {useEffect, useRef, useState, type CSSProperties, type MouseEvent, type RefObject, type TouchEvent, type UIEvent} from 'react';

import {ArrowLeft, ChevronLeft, ChevronRight, List, Settings} from 'lucide-react';
import {AnimatePresence, motion} from 'motion/react';

import {messages} from '@/i18n';
import type {SelectableBook, TocChapter} from '@/features/library/models/types';

import {ReaderSettingsSheet} from './ReaderSettingsSheet';
import {ReaderTocDrawer} from './ReaderTocDrawer';

const CHAPTER_PULL_TRIGGER_PX = 48;
const CHAPTER_PULL_CANCEL_THRESHOLD_PX = 8;
const EDGE_TOLERANCE_PX = 2;
const PULL_RESISTANCE_FACTOR = 0.78;
const readerChapterHeadingStyle: CSSProperties = {
  color: 'var(--color-fg-primary)',
  fontFamily: 'ui-sans-serif, system-ui, sans-serif',
  fontSize: '1.875rem',
  fontWeight: 700,
  lineHeight: 1.2,
  marginBottom: '3rem',
  textAlign: 'center',
};

interface ReaderOverlayProps {
  activeBook: SelectableBook | null;
  chapterParagraphs: string[];
  chapterTitle: string;
  chapters: TocChapter[];
  error: string | null;
  isOpen: boolean;
  isLoading: boolean;
  isSettingsOpen: boolean;
  isTocOpen: boolean;
  isNextChapterAvailable: boolean;
  isPreviousChapterAvailable: boolean;
  readerRef: RefObject<HTMLDivElement | null>;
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
  onReaderLinkClick: (input: {chapterId: string; fragmentId: string | null}) => void;
  onRetry: () => void;
  onSelectChapter: (chapterId: string) => void;
  onShowReaderUI: () => void;
}

export function ReaderOverlay({
  activeBook,
  chapterParagraphs,
  chapterTitle,
  chapters,
  error,
  isOpen,
  isLoading,
  isSettingsOpen,
  isTocOpen,
  isNextChapterAvailable,
  isPreviousChapterAvailable,
  readerRef,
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
  onReaderLinkClick,
  onRetry,
  onSelectChapter,
  onShowReaderUI,
}: ReaderOverlayProps) {
  const readerTitle = activeBook?.title ?? messages.header.brand;
  const [desktopSidebarHoverState, setDesktopSidebarHoverState] = useState<'hidden' | 'peek' | 'full'>('hidden');
  const contentContainerRef = useRef<HTMLDivElement | null>(null);
  const edgePullRef = useRef<{
    canNavigate: boolean;
    direction: 'next' | 'previous' | null;
    edgeTouchY: number | null;
    furthestTouchY: number | null;
    isReady: boolean;
    latestTouchY: number | null;
    startTouchY: number | null;
  }>({
    canNavigate: false,
    direction: null,
    edgeTouchY: null,
    furthestTouchY: null,
    isReady: false,
    latestTouchY: null,
    startTouchY: null,
  });
  const topPullIndicatorRef = useRef<HTMLDivElement | null>(null);
  const topPullLabelRef = useRef<HTMLDivElement | null>(null);
  const bottomPullIndicatorRef = useRef<HTMLDivElement | null>(null);
  const bottomPullLabelRef = useRef<HTMLDivElement | null>(null);
  const pendingPullUiRef = useRef<{
    animate: boolean;
    canNavigate: boolean;
    direction: 'next' | 'previous' | null;
    distance: number;
    isReady: boolean;
  }>({
    animate: false,
    canNavigate: false,
    direction: null,
    distance: 0,
    isReady: false,
  });
  const pullAnimationFrameRef = useRef<number | null>(null);

  const desktopSidebarState = resolveDesktopSidebarState(showReaderUI ? 'peek' : 'hidden', desktopSidebarHoverState);
  const hasBodyChapterTitle = chapterParagraphs[0] ? isReaderHeadingParagraph(chapterParagraphs[0], chapterTitle) : false;

  useEffect(() => () => {
    if (pullAnimationFrameRef.current !== null) {
      cancelAnimationFrame(pullAnimationFrameRef.current);
    }
  }, []);

  const handleReaderContentClick = (event: MouseEvent<HTMLDivElement>) => {
    const linkElement = (event.target instanceof Element
      ? event.target.closest('a[data-reader-target-chapter]')
      : null) as HTMLAnchorElement | null;

    if (!linkElement) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();

    const chapterId = linkElement.dataset.readerTargetChapter;

    if (!chapterId) {
      return;
    }

    onReaderLinkClick({
      chapterId,
      fragmentId: linkElement.dataset.readerTargetFragment ?? null,
    });
  };

  const handleDesktopSidebarMouseMove = (event: MouseEvent<HTMLDivElement>) => {
    const distanceFromRight = event.currentTarget.getBoundingClientRect().right - event.clientX;

    if (distanceFromRight <= 72) {
      setDesktopSidebarHoverState('full');
      return;
    }

    if (distanceFromRight <= 144) {
      setDesktopSidebarHoverState('peek');
      return;
    }

    setDesktopSidebarHoverState('hidden');
  };

  const handleDesktopSidebarMouseLeave = () => {
    setDesktopSidebarHoverState('hidden');
  };

  const handleReaderMouseMove = (event: MouseEvent<HTMLDivElement>) => {
    onReaderActivity();
    handleDesktopSidebarMouseMove(event);
  };

  const applyPullResistance = (distance: number) => Math.min(distance * PULL_RESISTANCE_FACTOR, CHAPTER_PULL_TRIGGER_PX);

  const applyPullUi = () => {
    pullAnimationFrameRef.current = null;

    const contentElement = contentContainerRef.current;
    const topIndicatorElement = topPullIndicatorRef.current;
    const bottomIndicatorElement = bottomPullIndicatorRef.current;
    const topLabelElement = topPullLabelRef.current;
    const bottomLabelElement = bottomPullLabelRef.current;

    if (!contentElement || !topIndicatorElement || !bottomIndicatorElement || !topLabelElement || !bottomLabelElement) {
      return;
    }

    const {animate, canNavigate, direction, distance, isReady} = pendingPullUiRef.current;
    const offset = Math.min(distance, CHAPTER_PULL_TRIGGER_PX);
    const transitionDuration = animate ? '160ms' : '0ms';
    const topIndicatorOffset = direction === 'previous' ? offset - CHAPTER_PULL_TRIGGER_PX : -CHAPTER_PULL_TRIGGER_PX;
    const bottomIndicatorOffset = direction === 'next' ? CHAPTER_PULL_TRIGGER_PX - offset : CHAPTER_PULL_TRIGGER_PX;

    contentElement.style.transitionDuration = transitionDuration;
    contentElement.style.transform = 'translateY(0)';

    topIndicatorElement.style.transitionDuration = transitionDuration;
    topIndicatorElement.style.transform = `translateY(${topIndicatorOffset}px)`;
    topLabelElement.textContent = getPullIndicatorLabel('previous', direction === 'previous' && isReady, canNavigate);

    bottomIndicatorElement.style.transitionDuration = transitionDuration;
    bottomIndicatorElement.style.transform = `translateY(${bottomIndicatorOffset}px)`;
    bottomLabelElement.textContent = getPullIndicatorLabel('next', direction === 'next' && isReady, canNavigate);
  };

  const schedulePullUi = (input: {
    animate: boolean;
    canNavigate: boolean;
    direction: 'next' | 'previous' | null;
    distance: number;
    isReady: boolean;
  }) => {
    pendingPullUiRef.current = input;

    if (pullAnimationFrameRef.current !== null) {
      return;
    }

    pullAnimationFrameRef.current = requestAnimationFrame(applyPullUi);
  };

  const releaseEdgePull = (currentTouchY: number) => {
    edgePullRef.current.canNavigate = false;
    edgePullRef.current.direction = null;
    edgePullRef.current.edgeTouchY = null;
    edgePullRef.current.furthestTouchY = null;
    edgePullRef.current.isReady = false;
    edgePullRef.current.latestTouchY = currentTouchY;
    edgePullRef.current.startTouchY = currentTouchY;
    schedulePullUi({
      animate: false,
      canNavigate: false,
      direction: null,
      distance: 0,
      isReady: false,
    });
  };

  const resetEdgePull = (animate: boolean) => {
    edgePullRef.current.canNavigate = false;
    edgePullRef.current.direction = null;
    edgePullRef.current.edgeTouchY = null;
    edgePullRef.current.furthestTouchY = null;
    edgePullRef.current.isReady = false;
    edgePullRef.current.latestTouchY = null;
    edgePullRef.current.startTouchY = null;
    schedulePullUi({
      animate,
      canNavigate: false,
      direction: null,
      distance: 0,
      isReady: false,
    });
  };

  const handleReaderTouchStart = (event: TouchEvent<HTMLDivElement>) => {
    const touch = event.touches[0];

    if (!touch) {
      return;
    }

    edgePullRef.current.startTouchY = touch.clientY;
    edgePullRef.current.canNavigate = false;
    edgePullRef.current.direction = null;
    edgePullRef.current.edgeTouchY = null;
    edgePullRef.current.furthestTouchY = null;
    edgePullRef.current.isReady = false;
    edgePullRef.current.latestTouchY = touch.clientY;
    onReaderActivity();
    schedulePullUi({
      animate: false,
      canNavigate: false,
      direction: null,
      distance: 0,
      isReady: false,
    });
  };

  const handleReaderTouchMove = (event: TouchEvent<HTMLDivElement>) => {
    const touch = event.touches[0];
    const startTouchY = edgePullRef.current.startTouchY;

    if (!touch || startTouchY === null) {
      return;
    }

    const currentTouchY = touch.clientY;
    edgePullRef.current.latestTouchY = currentTouchY;
    const distanceFromStart = currentTouchY - startTouchY;
    const readerElement = event.currentTarget;
    const isAtTopEdge = readerElement.scrollTop <= EDGE_TOLERANCE_PX;
    const isAtBottomEdge = readerElement.scrollTop + readerElement.clientHeight >= readerElement.scrollHeight - EDGE_TOLERANCE_PX;

    if (edgePullRef.current.direction === 'previous') {
      const furthestTouchY = Math.max(edgePullRef.current.furthestTouchY ?? currentTouchY, currentTouchY);
      edgePullRef.current.furthestTouchY = furthestTouchY;
      const rollbackDistance = Math.max(furthestTouchY - currentTouchY, 0);
      const rawPullDistance = Math.max(currentTouchY - (edgePullRef.current.edgeTouchY ?? currentTouchY), 0);
      const pullDistance = applyPullResistance(rawPullDistance);

      if (rollbackDistance >= CHAPTER_PULL_CANCEL_THRESHOLD_PX) {
        releaseEdgePull(currentTouchY);
        return;
      }

      if (event.cancelable) {
        event.preventDefault();
      }

      const isReady = edgePullRef.current.canNavigate && pullDistance >= CHAPTER_PULL_TRIGGER_PX;
      edgePullRef.current.isReady = isReady;
      schedulePullUi({
        animate: false,
        canNavigate: edgePullRef.current.canNavigate,
        direction: 'previous',
        distance: pullDistance,
        isReady,
      });
      return;
    }

    if (edgePullRef.current.direction === 'next') {
      const furthestTouchY = Math.min(edgePullRef.current.furthestTouchY ?? currentTouchY, currentTouchY);
      edgePullRef.current.furthestTouchY = furthestTouchY;
      const rollbackDistance = Math.max(currentTouchY - furthestTouchY, 0);
      const rawPullDistance = Math.max((edgePullRef.current.edgeTouchY ?? currentTouchY) - currentTouchY, 0);
      const pullDistance = applyPullResistance(rawPullDistance);

      if (rollbackDistance >= CHAPTER_PULL_CANCEL_THRESHOLD_PX) {
        releaseEdgePull(currentTouchY);
        return;
      }

      if (event.cancelable) {
        event.preventDefault();
      }

      const isReady = edgePullRef.current.canNavigate && pullDistance >= CHAPTER_PULL_TRIGGER_PX;
      edgePullRef.current.isReady = isReady;
      schedulePullUi({
        animate: false,
        canNavigate: edgePullRef.current.canNavigate,
        direction: 'next',
        distance: pullDistance,
        isReady,
      });
      return;
    }

    if (isAtTopEdge && distanceFromStart > 0) {
      if (event.cancelable) {
        event.preventDefault();
      }

      edgePullRef.current.canNavigate = isPreviousChapterAvailable;
      edgePullRef.current.direction = 'previous';
      edgePullRef.current.edgeTouchY = currentTouchY;
      edgePullRef.current.furthestTouchY = currentTouchY;
      edgePullRef.current.isReady = false;
      schedulePullUi({
        animate: false,
        canNavigate: isPreviousChapterAvailable,
        direction: 'previous',
        distance: 0,
        isReady: false,
      });
      return;
    }

    if (isAtBottomEdge && distanceFromStart < 0) {
      if (event.cancelable) {
        event.preventDefault();
      }

      edgePullRef.current.canNavigate = isNextChapterAvailable;
      edgePullRef.current.direction = 'next';
      edgePullRef.current.edgeTouchY = currentTouchY;
      edgePullRef.current.furthestTouchY = currentTouchY;
      edgePullRef.current.isReady = false;
      schedulePullUi({
        animate: false,
        canNavigate: isNextChapterAvailable,
        direction: 'next',
        distance: 0,
        isReady: false,
      });
      return;
    }
  };

  const handleReaderTouchEnd = () => {
    const {direction, edgeTouchY, latestTouchY} = edgePullRef.current;

    if (direction === null || edgeTouchY === null || latestTouchY === null || isLoading) {
      resetEdgePull(true);
      return;
    }

    const rawPullDistance = direction === 'previous'
      ? latestTouchY - edgeTouchY
      : edgeTouchY - latestTouchY;
    const pullDistance = applyPullResistance(rawPullDistance);

    if (edgePullRef.current.canNavigate && pullDistance >= CHAPTER_PULL_TRIGGER_PX) {
      resetEdgePull(false);

      if (direction === 'previous') {
        onPreviousChapter();
      } else {
        onNextChapter();
      }
      return;
    }

    resetEdgePull(true);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="reader-view"
          ref={readerRef}
          animate={{opacity: 1, y: 0}}
          className="fixed inset-0 z-[100] overflow-y-auto overscroll-y-none bg-surface-reader"
          exit={{opacity: 0, y: '100%'}}
          initial={{opacity: 0, y: '100%'}}
          onMouseLeave={handleDesktopSidebarMouseLeave}
          onMouseMove={handleReaderMouseMove}
          onScroll={onReaderScroll}
          onTouchCancel={() => resetEdgePull(true)}
          onTouchEnd={handleReaderTouchEnd}
          onTouchMove={handleReaderTouchMove}
          onTouchStart={handleReaderTouchStart}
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

          <div className="pointer-events-none fixed inset-x-0 top-0 z-40 overflow-hidden md:hidden">
            <div
              ref={topPullIndicatorRef}
              className="bg-slate-300 text-slate-700 will-change-transform"
              style={{
                height: `${CHAPTER_PULL_TRIGGER_PX}px`,
                transform: `translateY(-${CHAPTER_PULL_TRIGGER_PX}px)`,
                transitionDuration: '0ms',
                transitionProperty: 'transform',
              }}
            >
              <div
                ref={topPullLabelRef}
                className="flex h-full items-end justify-center px-6 pb-3 text-center text-sm font-semibold"
              >
                {getPullIndicatorLabel('previous', false, false)}
              </div>
            </div>
          </div>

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
            className="relative mx-auto min-h-screen max-w-2xl cursor-pointer px-6 py-16 will-change-transform md:py-24"
            onClick={onShowReaderUI}
            style={{transform: 'translateY(0)', transitionDuration: '0ms', transitionProperty: 'transform'}}
          >
            <div className="mb-16 hidden justify-start md:flex">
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
            </div>

            {isLoading ? (
              <div className="rounded-3xl border border-border-subtle bg-surface px-6 py-12 text-center text-fg-secondary shadow-sm">
                {messages.reader.loading}
              </div>
            ) : error ? (
              <div className="space-y-4 rounded-3xl border border-red-100 bg-red-50 px-6 py-8 text-center">
                <p className="text-sm text-red-700">{error}</p>
                <button
                  className="rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-fg-primary shadow-sm"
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
              <div
                className="reader-content space-y-8 font-serif text-lg leading-relaxed text-slate-800 md:text-xl"
                onClick={handleReaderContentClick}
              >
                {!hasBodyChapterTitle && (
                  <h2
                    className="reader-chapter-heading mb-12 text-center font-sans text-3xl font-bold leading-tight text-fg-primary"
                    style={readerChapterHeadingStyle}
                  >
                    {chapterTitle}
                  </h2>
                )}
                {chapterParagraphs.length > 0
                  ? chapterParagraphs.map((paragraph, index) => renderReaderParagraph(paragraph, `${chapterTitle}-${index}`, index, chapterTitle))
                  : <p>{messages.reader.emptyChapter}</p>}
              </div>
            )}

            <div className="mt-16 hidden items-center justify-center gap-4 border-t border-border-subtle pb-12 pt-12 sm:gap-8 md:flex">
              <button
                className="group flex items-center gap-2 rounded-full px-2 py-3.5 text-sm font-medium text-fg-secondary transition-colors hover:text-fg-primary disabled:cursor-not-allowed disabled:opacity-40 sm:px-6"
                disabled={!isPreviousChapterAvailable || isLoading}
                onClick={(event) => {
                  event.stopPropagation();
                  onPreviousChapter();
                }}
                type="button"
              >
                <ChevronLeft className="h-4 w-4 transition-transform group-hover:-translate-x-1" />
                {messages.reader.previous}
              </button>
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

            <div
              className="pointer-events-none absolute inset-x-0 top-full overflow-hidden md:hidden"
              style={{height: `${CHAPTER_PULL_TRIGGER_PX}px`}}
            >
              <div
                ref={bottomPullIndicatorRef}
                className="bg-slate-300 text-slate-700 will-change-transform"
                style={{
                  height: `${CHAPTER_PULL_TRIGGER_PX}px`,
                  transform: `translateY(${CHAPTER_PULL_TRIGGER_PX}px)`,
                  transitionDuration: '0ms',
                  transitionProperty: 'transform',
                }}
              >
                <div
                  ref={bottomPullLabelRef}
                  className="flex h-full items-start justify-center px-6 pt-3 text-center text-sm font-semibold"
                >
                  {getPullIndicatorLabel('next', false, false)}
                </div>
              </div>
            </div>
          </div>

          <ReaderTocDrawer
            chapters={chapters}
            isOpen={isTocOpen}
            onClose={onCloseToc}
            onSelectChapter={onSelectChapter}
          />

          <ReaderSettingsSheet
            isOpen={isSettingsOpen}
            onClose={onCloseSettings}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function resolveDesktopSidebarState(
  baseState: 'hidden' | 'peek',
  hoverState: 'hidden' | 'peek' | 'full',
) {
  if (hoverState === 'full') {
    return 'full';
  }

  if (hoverState === 'peek' || baseState === 'peek') {
    return 'peek';
  }

  return 'hidden';
}

function renderReaderParagraph(paragraph: string, key: string, index: number, chapterTitle: string) {
  const readerHeading = parseReaderHeadingParagraph(paragraph)
    ?? (index === 0 && hasMatchingReaderHeadingText(paragraph, chapterTitle) ? {html: paragraph} : null);

  if (readerHeading) {
    return (
      <h2
        key={key}
        dangerouslySetInnerHTML={{__html: readerHeading.html}}
        className={index === 0
          ? 'reader-chapter-heading mb-12 text-center font-sans text-3xl font-bold leading-tight text-fg-primary'
          : 'reader-section-heading text-xl font-bold text-fg-primary'}
        style={index === 0 ? readerChapterHeadingStyle : undefined}
      />
    );
  }

  return (
    <p
      key={key}
      dangerouslySetInnerHTML={{__html: paragraph}}
      className="reader-paragraph"
    />
  );
}

function parseReaderHeadingParagraph(paragraph: string) {
  const match = paragraph.trim().match(/^<span class="reader-heading-source" data-reader-heading-level="[1-6]">([\s\S]*)<\/span>$/);

  if (!match) {
    return null;
  }

  return {html: match[1] ?? ''};
}

function isReaderHeadingParagraph(paragraph: string, chapterTitle: string) {
  return parseReaderHeadingParagraph(paragraph) !== null || hasMatchingReaderHeadingText(paragraph, chapterTitle);
}

function hasMatchingReaderHeadingText(html: string, chapterTitle: string) {
  const paragraphText = normalizeReaderHeadingText(stripMarkupToText(stripRubyAnnotationHtml(html)));
  const titleText = normalizeReaderHeadingText(chapterTitle);

  return paragraphText.length > 0 && paragraphText === titleText;
}

function normalizeReaderHeadingText(value: string) {
  return value
    .normalize('NFKC')
    .replace(/[\s\p{P}\p{S}]+/gu, '');
}

function stripRubyAnnotationHtml(value: string) {
  return value
    .replace(/<rt\b[^>]*>[\s\S]*?<\/rt>/gi, '')
    .replace(/<rp\b[^>]*>[\s\S]*?<\/rp>/gi, '');
}

function stripMarkupToText(value: string) {
  const textWithEntities = value.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  const parser = document.createElement('textarea');
  parser.innerHTML = textWithEntities;
  return parser.value;
}

function getPullIndicatorLabel(direction: 'next' | 'previous', isReady: boolean, canNavigate: boolean) {
  if (!canNavigate) {
    return direction === 'previous' ? 'This is the first chapter' : 'This is the last chapter';
  }

  if (direction === 'previous') {
    return isReady ? 'Release to go to previous chapter' : 'Pull to go to previous chapter';
  }

  return isReady ? 'Release to go to next chapter' : 'Pull to go to next chapter';
}
