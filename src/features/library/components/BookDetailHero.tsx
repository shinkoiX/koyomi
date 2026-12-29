import type {NavigationEntry} from '@shared/library/bookNavigation.js';
import {BookOpen, Clock, Gauge, Heart, HeartOff, Trash2} from 'lucide-react';

import {CoverImage} from '@/components/shared/CoverImage';
import {BookCompletionBadge} from '@/features/library/components/BookCompletionBadge';
import {
  getLastReadLabel,
  getReadingProgressLabel,
} from '@/features/library/models/bookDetailPresentation';
import type {BookContentLabels} from '@/features/library/models/bookContentLabels';
import type {BookChapter, LibraryBook, MangaVolumeItemActions} from '@/features/library/models/types';
import {messages} from '@/i18n';
import {themeClasses} from '@/theme/tokens';

import {VolumeCover} from './VolumeCover';
import {BookDescription} from './BookDescription';

export function BookDetailHero({
  book,
  volume,
  canResume,
  mangaVolumeActions,
  navigation,
  chapters,
  contentLabels,
  deleteError,
  isChapterLoading,
  isCompletedPending,
  isDeletingBook,
  isFavorite,
  isFavoritePending,
  onOpenDelete,
  onStartReading,
  onToggleCompleted,
  onToggleFavorite,
}: {
  book: LibraryBook;
  volume?: BookChapter;
  canResume: boolean;
  mangaVolumeActions: MangaVolumeItemActions;
  navigation?: NavigationEntry[];
  chapters: BookChapter[];
  contentLabels: BookContentLabels;
  deleteError: string | null;
  isChapterLoading: boolean;
  isCompletedPending: boolean;
  isDeletingBook: boolean;
  isFavorite: boolean;
  isFavoritePending: boolean;
  onOpenDelete: () => void;
  onStartReading: () => void;
  onToggleCompleted: () => void;
  onToggleFavorite: () => void;
}) {
  const isManga = book.bookType === 'Manga';
  const isMultiVolumeManga = isManga && chapters.length > 1;
  const FavoriteActionIcon = isFavorite ? HeartOff : Heart;

  const cover = (
    <CoverImage
      cover={isMultiVolumeManga ? (volume?.coverThumbnail || book.cover) : book.cover}
      imageClassName="aspect-[2/3] w-full rounded-lg border border-border-subtle object-cover shadow-md"
      title={isMultiVolumeManga ? (volume?.title ?? book.title) : book.title}
    />
  );
  const count = navigation?.length ?? chapters.length;
  const position = volume?.volume?.number ?? book.volume?.number;
  const volumeLabel = position != null
    ? messages.book.volumeNumber(position)
    : isMultiVolumeManga
      ? volume?.title
      : undefined;
  const mangaMetadataParts = [
    volumeLabel,
    volume?.pageCount != null ? messages.book.pageCount(volume.pageCount) : undefined,
  ].filter(Boolean);
  return (
    <div className="grid grid-cols-[30%_minmax(0,1fr)] items-center gap-x-4 gap-y-5 md:grid-cols-[10rem_minmax(0,1fr)] md:gap-x-9">
      <div className="relative md:row-span-2">
        {isMultiVolumeManga && volume ? (
          <VolumeCover actions={mangaVolumeActions} volume={volume} volumes={chapters}>{cover}</VolumeCover>
        ) : cover}
        <BookCompletionBadge
          className="absolute left-3 top-3 z-10"
          isCompleted={isMultiVolumeManga && volume ? volume.isCompleted : book.isCompleted}
          isPending={isMultiVolumeManga && volume ? mangaVolumeActions.isPending : isCompletedPending}
          onToggle={isMultiVolumeManga && volume ? () => mangaVolumeActions.onToggle(volume.id) : onToggleCompleted}
        />
      </div>

      <div className="min-w-0 space-y-3 md:self-end">
        <div>
          <h1 className="mb-2 break-words text-xl font-bold tracking-tight text-fg-primary md:text-3xl">
            {book.title}
          </h1>
          {volume?.volume?.subtitle && <p className="mb-2 break-words text-base text-fg-secondary">{volume.volume.subtitle}</p>}
          <p className="text-sm font-medium md:text-base text-accent">{book.author}</p>
        </div>

        <div className={`flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium md:text-sm ${themeClasses.textSecondary}`}>
          {mangaMetadataParts.length > 0 && (
            <span className="flex items-center gap-1.5">
              <BookOpen className="h-4 w-4 shrink-0" />{mangaMetadataParts.join(' · ')}
            </span>
          )}
          {!isManga && count > 0 && <span>{count} {contentLabels.itemPlural}</span>}
          {canResume && <>
            <span className="flex items-center gap-1.5">
              <Gauge className="h-4 w-4" />
              {isManga && book.lastReadParagraphIndex != null
                ? messages.book.sourcePage(book.lastReadParagraphIndex + 1)
                : getReadingProgressLabel(book)}
            </span>
            <span className="flex items-center gap-1.5"><Clock className="h-4 w-4" />{getLastReadLabel(book)}</span>
          </>}
        </div>
      </div>
      <div className="col-span-2 space-y-4 md:col-span-1 md:self-start">
        {book.description && book.description !== messages.book.defaultDescription && <BookDescription description={book.description} />}
        <div className="flex items-center gap-2 md:flex-wrap">
          <button
            className={`min-h-11 flex-1 rounded-full px-3 py-2 text-sm font-semibold md:w-48 md:flex-none ${themeClasses.primaryButton}`}
            disabled={isMultiVolumeManga && (isChapterLoading || !volume)}
            onClick={onStartReading}
            type="button"
          >
            {canResume ? messages.book.continueReading : messages.book.startReading}
          </button>
          <button
            aria-busy={isFavoritePending}
            className={`inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full p-3 text-sm font-semibold md:px-5 disabled:cursor-not-allowed disabled:opacity-60 ${themeClasses.secondaryButton}`}
            disabled={isFavoritePending}
            onClick={onToggleFavorite}
            type="button"
          >
            <FavoriteActionIcon className="h-4 w-4" />
            <span className="sr-only md:not-sr-only">{isFavorite ? messages.book.removeFromFavorite : messages.book.addToFavorite}</span>
          </button>
          <button
            aria-busy={isDeletingBook}
            className="inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full p-3 text-sm font-semibold text-danger sm:w-auto transition-colors hover:bg-danger-soft disabled:cursor-not-allowed disabled:opacity-60"
            disabled={isDeletingBook}
            onClick={onOpenDelete}
            type="button"
          >
            <Trash2 className="h-4 w-4" />
            <span className="sr-only lg:not-sr-only">{isDeletingBook ? messages.book.deletingAction : messages.book.deleteAction}</span>
          </button>
        </div>
        {deleteError ? <p className={`text-sm ${themeClasses.errorText}`}>{deleteError}</p> : null}
      </div>
    </div>
  );
}
