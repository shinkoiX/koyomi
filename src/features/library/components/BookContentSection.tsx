import type {NavigationEntry, ReadingTarget} from '@shared/library/bookNavigation.js';
import type {BookContentLabels} from '../models/bookContentLabels';
import type {BookChapter} from '../models/types';
import {messages} from '@/i18n';
import {themeClasses} from '@/theme/tokens';
import {ChapterDirectoryList} from './ChapterDirectoryList';

export function BookContentSection({
  chapters, contentLabels, error, isLoading, isManga, navigation, onRetry, onSelectChapter,
}: {
  chapters: BookChapter[];
  contentLabels: BookContentLabels;
  error: string | null;
  isLoading: boolean;
  isManga: boolean;
  navigation?: NavigationEntry[];
  onRetry: () => void;
  onSelectChapter: (target: ReadingTarget) => void;
}) {
  if (error) return (
    <div className="flex items-center justify-between gap-4 text-sm text-fg-secondary">
      {error}
      <button className={`rounded-full px-4 py-2 ${themeClasses.secondaryButton}`} onClick={onRetry} type="button">
        {messages.common.retry}
      </button>
    </div>
  );
  if (isLoading) return <p className="text-sm text-fg-secondary">{contentLabels.loading}</p>;
  if (navigation ? !navigation.length : isManga || !chapters.length) return null;
  return (
    <section className="border-t border-border-subtle pt-6">
      <h2 className="mb-3 text-lg font-bold text-fg-primary">{messages.book.chapters}</h2>
      {navigation ? (
        <div className="divide-y divide-border-subtle">
          {navigation.map((entry) => (
            <button
              className="flex min-h-11 w-full items-center justify-between gap-4 py-3 text-left text-sm font-medium text-fg-primary hover:text-accent"
              key={JSON.stringify([entry.chapterId, entry.index, entry.side])}
              onClick={() => onSelectChapter(entry)}
              type="button"
            >
              <span className="min-w-0 break-words">{entry.title}</span>
              {isManga && <span className="shrink-0 text-xs text-fg-secondary">{messages.book.sourcePage(entry.index + 1)}</span>}
            </button>
          ))}
        </div>
      ) : (
        <ChapterDirectoryList
          chapters={chapters}
          defaultExpandedGroups="none"
          itemPluralLabel={contentLabels.itemPlural}
          onSelectChapter={(chapterId) => onSelectChapter({chapterId, index: 0})}
          variant="detail"
        />
      )}
    </section>
  );
}
