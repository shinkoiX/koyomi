import {useEffect, useState} from 'react';

import {ChevronDown, ChevronUp, X} from 'lucide-react';
import {AnimatePresence, motion} from 'motion/react';

import {ChapterDirectoryList} from '@/features/library/components/ChapterDirectoryList';
import type {ReaderVolumeItem, TocChapter} from '@/features/library/models/types';
import {resolveReaderTocState, type ReaderTocTab} from '@/features/reader/models/readerTocSections';
import {messages} from '@/i18n';
import {ReaderVolumeList} from './ReaderVolumeList';

interface ReaderTocDrawerProps {
  chapters: TocChapter[];
  hasToc?: boolean;
  itemPluralLabel?: string;
  isOpen: boolean;
  onClose: () => void;
  onSelectChapter: (chapterId: string) => void;
  onSelectVolume?: (volumeId: string) => void;
  title?: string;
  volumes?: ReaderVolumeItem[];
}

export function ReaderTocDrawer({
  chapters,
  hasToc = chapters.length > 0,
  itemPluralLabel = messages.book.chapters,
  isOpen,
  onClose,
  onSelectChapter,
  onSelectVolume,
  title = messages.reader.tableOfContents,
  volumes = [],
}: ReaderTocDrawerProps) {
  const tocState = resolveReaderTocState({chapters, hasExplicitToc: hasToc, volumes});
  const [activeTab, setActiveTab] = useState<ReaderTocTab>(tocState.defaultTab);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(tocState.defaultTab);
    }
  }, [isOpen, tocState.defaultTab, tocState.hasTabs]);

  const currentTab: ReaderTocTab = tocState.hasTabs ? activeTab : tocState.defaultTab;
  const index = tocState.displayChapters.findIndex((entry) => entry.isActive);
  const previous = tocState.displayChapters[index - 1];
  const next = tocState.displayChapters[index + 1];
  const showChapterStepControls = currentTab === 'contents' &&
    index >= 0 &&
    tocState.displayChapters.some((item) => item.majorTitle);
  const headingTitle = currentTab === 'volumes' ? messages.reader.volumes : title;

  const handleSelectVolume = (volumeId: string) => {
    const selected = volumes.find((item) => item.id === volumeId);
    onClose();
    if (!selected?.isActive) {
      onSelectVolume?.(volumeId);
    }
  };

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
            <div className={`flex items-center justify-between gap-2 border-b border-border-subtle bg-surface px-5 ${tocState.hasTabs ? 'pt-1' : 'py-4'}`}>
              {tocState.hasTabs ? (
                <div
                  className="inline-flex min-w-0 items-center gap-5"
                  role="tablist"
                >
                  {([
                    {id: 'contents', label: messages.reader.contents},
                    {id: 'volumes', label: messages.reader.volumes},
                  ] as const).map((tab) => {
                    const isSelected = currentTab === tab.id;
                    return (
                      <button
                        aria-selected={isSelected}
                        className={`relative py-3.5 text-sm font-semibold tracking-tight transition-colors ${
                          isSelected
                            ? 'text-fg-primary'
                            : 'text-fg-tertiary hover:text-fg-secondary'
                        }`}
                        key={tab.id}
                        onClick={() => setActiveTab(tab.id)}
                        role="tab"
                        type="button"
                      >
                        {tab.label}
                        {isSelected ? (
                          <span
                            aria-hidden="true"
                            className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-accent"
                          />
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <h3 className="text-base font-bold tracking-tight text-fg-primary">{headingTitle}</h3>
              )}

              {showChapterStepControls && (
                <div className="ml-auto flex shrink-0">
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
                aria-label={messages.common.close}
                className="shrink-0 rounded-full p-2 text-fg-tertiary transition-colors hover:bg-surface-muted hover:text-fg-primary"
                onClick={onClose}
                type="button"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-1 overflow-y-auto bg-surface p-4 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
              {currentTab === 'volumes' ? (
                <ReaderVolumeList onSelectVolume={handleSelectVolume} volumes={volumes} />
              ) : tocState.displayChapters.length > 0 ? (
                <ChapterDirectoryList
                  chapters={tocState.displayChapters}
                  defaultExpandedGroups="active"
                  itemPluralLabel={itemPluralLabel}
                  onSelectChapter={onSelectChapter}
                  variant="drawer"
                />
              ) : (
                <p className="py-12 text-center text-sm text-fg-secondary">
                  {messages.reader.emptyContents}
                </p>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
