import {BookOpen, Clock, Gauge, Heart, HeartOff, Trash2} from 'lucide-react';

import {CoverImage} from '@/components/shared/CoverImage';
import {BookCompletionBadge} from '@/features/library/components/BookCompletionBadge';
import {
  getLastReadLabel,
  getReadingProgressLabel,
  hasReadingProgress,
} from '@/features/library/models/bookDetailPresentation';
import type {BookContentLabels} from '@/features/library/models/bookContentLabels';
import type {BookChapter, LibraryBook} from '@/features/library/models/types';
import {messages} from '@/i18n';
import {themeClasses} from '@/theme/tokens';

import {BookDescription} from './BookDescription';

export function BookDetailHero({
  book,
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
  const FavoriteActionIcon = isFavorite ? HeartOff : Heart;

  return (
    <div className="flex flex-col items-start gap-8 md:flex-row md:gap-12">
      <div className="relative w-40 shrink-0 md:w-56">
        <CoverImage
          cover={book.cover}
          imageClassName="aspect-[2/3] w-full rounded-xl border border-border-subtle object-cover shadow-lg"
          title={book.title}
        />
        <BookCompletionBadge
          className="absolute left-3 top-3 z-10"
          isCompleted={book.isCompleted}
          isPending={isCompletedPending}
          onToggle={isManga && book.isCompleted ? undefined : onToggleCompleted}
        />
      </div>

      <div className="w-full min-w-0 flex-1 space-y-6">
        <div>
          <h1 className="mb-2 text-3xl font-bold tracking-tight text-fg-primary md:text-4xl">
            {book.title}
          </h1>
          <p className="text-lg font-medium text-accent">{book.author}</p>
        </div>

        <div className={`flex flex-wrap items-center gap-4 text-sm font-medium ${themeClasses.textSecondary}`}>
          <span className="flex items-center gap-1.5">
            <Gauge className="h-4 w-4" />
            {getReadingProgressLabel(book)} {messages.book.readingProgress}
          </span>
          <span className="flex items-center gap-1.5">
            <Clock className="h-4 w-4" />
            {getLastReadLabel(book)} {messages.book.lastRead}
          </span>
          <span className="flex items-center gap-1.5">
            <BookOpen className="h-4 w-4" />
            {isChapterLoading ? contentLabels.loading : `${chapters.length} ${contentLabels.itemPlural}`}
          </span>
        </div>

        <BookDescription description={book.description} />

        <div className="flex flex-wrap gap-3 pt-2">
          <button
            className={`w-full rounded-full px-8 py-3 text-sm font-semibold sm:w-56 ${themeClasses.primaryButton}`}
            onClick={onStartReading}
            type="button"
          >
            {hasReadingProgress(book) ? messages.book.continueReading : messages.book.startReading}
          </button>
          <button
            aria-busy={isFavoritePending}
            className={`inline-flex w-full items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-semibold sm:w-56 disabled:cursor-not-allowed disabled:opacity-60 ${themeClasses.secondaryButton}`}
            disabled={isFavoritePending}
            onClick={onToggleFavorite}
            type="button"
          >
            <FavoriteActionIcon className="h-4 w-4" />
            {isFavorite ? messages.book.removeFromFavorite : messages.book.addToFavorite}
          </button>
          <button
            aria-busy={isDeletingBook}
            className="inline-flex w-full items-center justify-center gap-2 rounded-full px-8 py-3 text-sm font-semibold text-danger sm:w-auto transition-colors hover:bg-danger-soft disabled:cursor-not-allowed disabled:opacity-60"
            disabled={isDeletingBook}
            onClick={onOpenDelete}
            type="button"
          >
            <Trash2 className="h-4 w-4" />
            {isDeletingBook ? messages.book.deletingAction : messages.book.deleteAction}
          </button>
        </div>
        {deleteError ? <p className={`text-sm ${themeClasses.errorText}`}>{deleteError}</p> : null}
      </div>
    </div>
  );
}
