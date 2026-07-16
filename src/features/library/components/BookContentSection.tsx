import {useEffect, useState} from 'react';

import {BookContentViewToggle, type BookContentView} from './BookContentViewToggle';
import {ChapterDirectoryList} from './ChapterDirectoryList';
import {VolumeCoverGrid} from './VolumeCoverGrid';
import type {BookContentLabels} from '../models/bookContentLabels';
import type {BookChapter, MangaVolumeItemActions} from '../models/types';
import {messages} from '@/i18n';
import {themeClasses} from '@/theme/tokens';

export function BookContentSection({
  bookId,
  chapters,
  contentLabels,
  error,
  isLoading,
  isManga,
  mangaVolumeActions,
  onRetry,
  onSelectChapter,
}: {
  bookId: string;
  chapters: BookChapter[];
  contentLabels: BookContentLabels;
  error: string | null;
  isLoading: boolean;
  isManga: boolean;
  mangaVolumeActions: MangaVolumeItemActions;
  onRetry: () => void;
  onSelectChapter: (chapterId: string) => void;
}) {
  const [contentView, setContentView] = useState<BookContentView>('covers');

  useEffect(() => setContentView('covers'), [bookId]);

  return (
    <div className="border-t border-border-subtle pt-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h3 className="text-lg font-bold text-fg-primary">{contentLabels.allItems}</h3>
        <div className="flex items-center gap-2">
          {isManga ? <BookContentViewToggle onChange={setContentView} value={contentView} /> : null}
          {error ? (
            <button
              className={`rounded-full px-4 py-2 text-xs font-semibold ${themeClasses.secondaryButton}`}
              onClick={onRetry}
              type="button"
            >
              {messages.common.retry}
            </button>
          ) : null}
        </div>
      </div>

      {error ? (
        <p className={`text-sm ${themeClasses.textSecondary}`}>{error || contentLabels.unavailable}</p>
      ) : isLoading ? (
        <p className={`text-sm ${themeClasses.textSecondary}`}>{contentLabels.loading}</p>
      ) : isManga && contentView === 'covers' ? (
        <VolumeCoverGrid
          actions={mangaVolumeActions}
          onSelectVolume={onSelectChapter}
          volumes={chapters}
        />
      ) : (
        <ChapterDirectoryList
          chapters={chapters}
          defaultExpandedGroups="none"
          itemPluralLabel={contentLabels.itemPlural}
          mangaVolumeActions={isManga ? mangaVolumeActions : undefined}
          onSelectChapter={onSelectChapter}
          variant="detail"
        />
      )}
    </div>
  );
}
