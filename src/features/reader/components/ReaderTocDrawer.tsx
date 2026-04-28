import {X} from 'lucide-react';
import {AnimatePresence, motion} from 'motion/react';

import {messages} from '@/i18n';
import type {TocChapter} from '@/features/library/models/types';

interface ReaderTocDrawerProps {
  chapters: TocChapter[];
  isOpen: boolean;
  onClose: () => void;
  onSelectChapter: (chapterId: string) => void;
}

export function ReaderTocDrawer({
  chapters,
  isOpen,
  onClose,
  onSelectChapter,
}: ReaderTocDrawerProps) {
  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            animate={{opacity: 1}}
            className="fixed inset-0 z-[110] bg-overlay/20 backdrop-blur-sm"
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
              <h3 className="text-lg font-bold text-fg-primary">{messages.reader.tableOfContents}</h3>
              <button
                className="rounded-full p-2 text-fg-tertiary transition-colors hover:bg-surface-muted hover:text-fg-primary"
                onClick={onClose}
                type="button"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-1 overflow-y-auto bg-surface p-4">
              {chapters.map((chapter) => (
                <button
                  key={chapter.id}
                  className={`w-full rounded-xl px-4 py-3 text-left text-sm transition-colors ${
                    chapter.isActive
                      ? 'bg-accent-soft font-semibold text-accent'
                      : 'text-fg-secondary hover:bg-surface-muted hover:text-fg-primary'
                  }`}
                  onClick={() => onSelectChapter(chapter.id)}
                  type="button"
                >
                  {chapter.title}
                </button>
              ))}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
