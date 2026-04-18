import {useState, type MouseEvent, type RefObject, type UIEvent} from 'react';

import {ArrowLeft, ChevronLeft, ChevronRight, List, Settings} from 'lucide-react';
import {AnimatePresence, motion} from 'motion/react';

import {messages} from '@/i18n';
import type {SelectableBook, TocChapter} from '@/features/library/models/types';

import {ReaderSettingsSheet} from './ReaderSettingsSheet';
import {ReaderTocDrawer} from './ReaderTocDrawer';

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

  const desktopSidebarState = resolveDesktopSidebarState(showReaderUI ? 'peek' : 'hidden', desktopSidebarHoverState);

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

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="reader-view"
          ref={readerRef}
          animate={{opacity: 1, y: 0}}
          className="fixed inset-0 z-[100] overflow-y-auto bg-surface-reader"
          exit={{opacity: 0, y: '100%'}}
          initial={{opacity: 0, y: '100%'}}
          onMouseLeave={handleDesktopSidebarMouseLeave}
          onMouseMove={handleReaderMouseMove}
          onScroll={onReaderScroll}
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
                  className="rounded-full p-2 text-fg-secondary transition-colors hover:bg-surface-muted hover:text-fg-primary"
                  onClick={onCloseReader}
                  type="button"
                >
                  <ArrowLeft className="h-5 w-5" />
                </button>

                <div className="text-center">
                  <div className="text-xs font-semibold uppercase tracking-wider text-fg-tertiary">
                    {readerTitle}
                  </div>
                  <div className="text-sm font-bold text-fg-primary">{chapterTitle}</div>
                </div>

                <div className="flex items-center gap-2">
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
            className="mx-auto min-h-screen max-w-2xl cursor-pointer px-6 py-16 md:py-24"
            onClick={onShowReaderUI}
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

            <h1 className="mb-12 text-center text-3xl font-bold text-fg-primary">
              {readerTitle}
              <span className="mt-2 block text-xl font-medium text-fg-secondary">{chapterTitle}</span>
            </h1>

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
                {chapterParagraphs.length > 0
                  ? chapterParagraphs.map((paragraph, index) => (
                    <p
                      key={`${chapterTitle}-${index}`}
                      dangerouslySetInnerHTML={{__html: paragraph}}
                      className="reader-paragraph"
                    />
                  ))
                  : <p>{messages.reader.emptyChapter}</p>}
              </div>
            )}

            <div className="mt-16 flex items-center justify-center gap-4 border-t border-border-subtle pb-12 pt-12 sm:gap-8">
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
