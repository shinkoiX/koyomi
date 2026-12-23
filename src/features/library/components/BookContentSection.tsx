import {useMemo} from 'react';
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
  const directory = useMemo(() => navigation
    ? navigation.map((entry, index) => ({id: String(index), title: entry.title}))
    : chapters, [chapters, navigation]);
  if (error) return (
    <div className="flex items-center justify-between gap-4 text-sm text-fg-secondary">
      {error}
      <button className={`rounded-full px-4 py-2 ${themeClasses.secondaryButton}`} onClick={onRetry} type="button">
        {messages.common.retry}
      </button>
    </div>
  );
  if (isLoading) return <p className="text-sm text-fg-secondary">{contentLabels.loading}</p>;
  if (!directory.length || (isManga && !navigation)) return null;
  return (
    <section className="border-t border-border-subtle pt-6">
      <h2 className="mb-3 text-lg font-bold text-fg-primary">{messages.book.chapters}</h2>
      <ChapterDirectoryList
        chapters={directory}
        defaultExpandedGroups="none"
        itemPluralLabel={messages.book.chapters}
        onSelectChapter={(id) => onSelectChapter(navigation ? navigation[Number(id)] : {chapterId: id, index: 0})}
        variant="detail"
      />
    </section>
  );
}
