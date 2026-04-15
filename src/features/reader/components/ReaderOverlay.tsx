import {type RefObject, type UIEvent} from 'react';

import {ArrowLeft, ChevronLeft, ChevronRight, List, Settings} from 'lucide-react';
import {AnimatePresence, motion} from 'motion/react';

import {messages} from '@/i18n';
import type {SelectableBook, TocChapter} from '@/features/library/models/types';

import {ReaderSettingsSheet} from './ReaderSettingsSheet';
import {ReaderTocDrawer} from './ReaderTocDrawer';

interface ReaderOverlayProps {
  activeBook: SelectableBook | null;
  chapterParagraphs: string[];
  chapters: TocChapter[];
  isOpen: boolean;
  isSettingsOpen: boolean;
  isTocOpen: boolean;
  readerRef: RefObject<HTMLDivElement | null>;
  showReaderUI: boolean;
  onCloseReader: () => void;
  onCloseSettings: () => void;
  onCloseToc: () => void;
  onOpenSettings: () => void;
  onOpenToc: () => void;
  onReaderScroll: (event: UIEvent<HTMLDivElement>) => void;
  onSelectChapter: () => void;
  onToggleReaderUI: () => void;
}

export function ReaderOverlay({
  activeBook,
  chapterParagraphs,
  chapters,
  isOpen,
  isSettingsOpen,
  isTocOpen,
  readerRef,
  showReaderUI,
  onCloseReader,
  onCloseSettings,
  onCloseToc,
  onOpenSettings,
  onOpenToc,
  onReaderScroll,
  onSelectChapter,
  onToggleReaderUI,
}: ReaderOverlayProps) {
  const readerTitle = activeBook?.title ?? messages.header.brand;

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
          onScroll={onReaderScroll}
          transition={{type: 'spring', damping: 25, stiffness: 200}}
        >
          <AnimatePresence>
            {showReaderUI && (
              <>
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
                    <div className="text-sm font-bold text-fg-primary">{messages.reader.chapterTitle}</div>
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

                <motion.div
                  animate={{opacity: 1}}
                  className="fixed bottom-24 right-0 z-50 hidden md:flex"
                  exit={{opacity: 0}}
                  initial={{opacity: 0}}
                  transition={{duration: 0.2}}
                >
                  <div className="group/outer relative">
                    <div className="absolute -inset-y-12 -left-12 right-0 bg-transparent" />

                    <div className="relative flex translate-x-[calc(100%-4px)] flex-col gap-3 py-4 opacity-30 transition-all duration-300 ease-out group-hover/outer:translate-x-0 group-hover/outer:opacity-100">
                      {[
                        {label: messages.common.back, icon: ArrowLeft, action: onCloseReader},
                        {label: messages.reader.readingSettings, icon: Settings, action: onOpenSettings},
                        {label: messages.reader.tableOfContents, icon: List, action: onOpenToc},
                      ].map(({label, icon: Icon, action}) => (
                        <button
                          key={label}
                          className="flex h-14 w-14 items-center justify-start rounded-l-xl border border-r-0 border-border-subtle bg-surface pl-3 text-fg-secondary shadow-lg transition-colors hover:text-accent"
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
              </>
            )}
          </AnimatePresence>

          <div
            className="mx-auto min-h-screen max-w-2xl cursor-pointer px-6 py-16 md:py-24"
            onClick={onToggleReaderUI}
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
              {messages.reader.chapterHeading}
              <span className="mt-2 block text-xl font-medium text-fg-secondary">
                {messages.reader.chapterSubheading}
              </span>
            </h1>

            <div className="space-y-8 font-serif text-lg leading-relaxed text-slate-800 md:text-xl">
              {chapterParagraphs.map((paragraph, index) => (
                <p key={index}>{paragraph}</p>
              ))}
              {chapterParagraphs.map((paragraph, index) => (
                <p key={`copy-${index}`}>{paragraph}</p>
              ))}
              {chapterParagraphs.map((paragraph, index) => (
                <p key={`copy-2-${index}`}>{paragraph}</p>
              ))}
            </div>

            <div className="mt-16 flex items-center justify-center gap-4 border-t border-border-subtle pb-12 pt-12 sm:gap-8">
              <button
                className="group flex items-center gap-2 rounded-full px-2 py-3.5 text-sm font-medium text-fg-secondary transition-colors hover:text-fg-primary sm:px-6"
                type="button"
              >
                <ChevronLeft className="h-4 w-4 transition-transform group-hover:-translate-x-1" />
                {messages.reader.previous}
              </button>
              <button
                className="group flex items-center gap-2 rounded-full border border-border-subtle bg-surface px-6 py-3.5 text-sm font-bold text-fg-primary shadow-sm transition-all hover:border-accent hover:text-accent sm:px-8"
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
