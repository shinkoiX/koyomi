import {ChevronDown, ChevronUp, X} from 'lucide-react';
import {AnimatePresence, motion} from 'motion/react';

import {ChapterDirectoryList} from '@/features/library/components/ChapterDirectoryList';
import {messages} from '@/i18n';
import type {TocChapter} from '@/features/library/models/types';

interface ReaderTocDrawerProps {
  chapters: TocChapter[];
  itemPluralLabel?: string;
  isOpen: boolean;
  onClose: () => void;
  onSelectChapter: (chapterId: string) => void;
  title?: string;
}

export function ReaderTocDrawer({
  chapters,
  itemPluralLabel = messages.book.chapters,
  isOpen,
  onClose,
  onSelectChapter,
  title = messages.reader.tableOfContents,
}: ReaderTocDrawerProps) {
  const index = chapters.findIndex((entry) => entry.isActive);
  const previous = chapters[index - 1];
  const next = chapters[index + 1];
  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            animate={{opacity: 1}}
            className="fixed inset-0 z-[110] bg-overlay/20"
            exit={{opacity: 0}}
            initial={{opacity: 0}}
            onClick={onClose}
          />

          <motion.div
            animate={{x: 0}}
            className="fixed bottom-0 right-0 top-0 z-[120] flex w-80 max-w-[80vw] flex-col bg-surface shadow-2xl"
            exit={{x: '100%'}}
            initial={{x: '100%'}}
            transition={{type: 'spring', damping: 25, stiffness: 200}}
          >
            <div className="flex items-center justify-between border-b border-border-subtle bg-surface p-6">
              <h3 className="text-lg font-bold text-fg-primary">{title}</h3>
              {index >= 0 && chapters.some((item) => item.majorTitle) && (
                <div className="ml-auto flex">
                  {[previous, next].map((item, direction) => {
                    const Icon = direction ? ChevronDown : ChevronUp;
                    return (
                      <button
                        aria-label={direction ? messages.reader.nextChapter : messages.reader.previousChapter}
                        className="rounded-full p-2 text-fg-secondary hover:bg-surface-muted disabled:opacity-30"
                        disabled={!item}
                        key={direction}
                        onClick={() => onSelectChapter(item.id)}
                        type="button"
                      ><Icon className="h-5 w-5" /></button>
                    );
                  })}
                </div>
              )}
              <button
                className="rounded-full p-2 text-fg-tertiary transition-colors hover:bg-surface-muted hover:text-fg-primary"
                onClick={onClose}
                type="button"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-1 overflow-y-auto bg-surface p-4 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
              <ChapterDirectoryList
                chapters={chapters}
                defaultExpandedGroups="active"
                itemPluralLabel={itemPluralLabel}
                onSelectChapter={onSelectChapter}
                variant="drawer"
              />
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
