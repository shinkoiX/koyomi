import {useEffect, useRef, useState} from 'react';
import {ArrowLeft, BookOpen, Clock, Gauge, Heart, HeartOff, Trash2} from 'lucide-react';
import {motion} from 'motion/react';

import {CoverImage} from '@/components/shared/CoverImage';
import {BookContentViewToggle, type BookContentView} from '@/features/library/components/BookContentViewToggle';
import {BookCompletionBadge} from '@/features/library/components/BookCompletionBadge';
import {BookDeleteDialog} from '@/features/library/components/BookDeleteDialog';
import {ChapterDirectoryList} from '@/features/library/components/ChapterDirectoryList';
import {VolumeCoverGrid} from '@/features/library/components/VolumeCoverGrid';
import {messages} from '@/i18n';
import {themeClasses} from '@/theme/tokens';

import type {BookContentLabels} from '../models/bookContentLabels';
import type {
  BookChapter,
  LibraryBook,
  MangaVolumeItemActions,
  ReadingBook,
  SelectableBook,
} from '../models/types';

interface BookDetailViewProps {
  book: LibraryBook;
  chapters: BookChapter[];
  chapterError: string | null;
  contentLabels: BookContentLabels;
  deleteError: string | null;
  isChapterLoading: boolean;
  isCompletedPending: boolean;
  isDeletingBook: boolean;
  isFavorite: boolean;
  isFavoritePending: boolean;
  mangaVolumeActions: MangaVolumeItemActions;
  onBack: () => void;
  onDeleteBook: (options: {deleteSourceFiles: boolean}) => Promise<void> | void;
  onSelectChapter: (chapterId: string) => void;
  onStartReading: () => void;
  onRetryChapters: () => void;
  onToggleCompleted: () => void;
  onToggleFavorite: () => void;
}

export function BookDetailView({
  book,
  chapters,
  chapterError,
  contentLabels,
  deleteError,
  isChapterLoading,
  isCompletedPending,
  isDeletingBook,
  isFavorite,
  isFavoritePending,
  mangaVolumeActions,
  onBack,
  onDeleteBook,
  onRetryChapters,
  onSelectChapter,
  onStartReading,
  onToggleCompleted,
  onToggleFavorite,
}: BookDetailViewProps) {
  const readingProgress = getReadingProgressLabel(book);
  const lastRead = getLastReadLabel(book);
  const primaryReadingActionLabel = hasReadingProgress(book)
    ? messages.book.continueReading
    : messages.book.startReading;
  const FavoriteActionIcon = isFavorite ? HeartOff : Heart;
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [isDescriptionExpanded, setIsDescriptionExpanded] = useState(false);
  const [isDescriptionFoldable, setIsDescriptionFoldable] = useState(false);
  const [contentView, setContentView] = useState<BookContentView>('covers');
  const descriptionContentRef = useRef<HTMLParagraphElement | null>(null);
  const descriptionMeasureRef = useRef<HTMLParagraphElement | null>(null);
  const descriptionText = book.description ?? messages.book.defaultDescription;
  const isManga = book.bookType === 'Manga';
  const descriptionClassName = [
    'max-w-2xl leading-relaxed',
    themeClasses.textSecondary,
    isDescriptionFoldable && !isDescriptionExpanded
      ? 'line-clamp-4'
      : '',
  ].filter(Boolean).join(' ');

  useEffect(() => {
    setIsDescriptionExpanded(false);
    setIsDescriptionFoldable(false);
  }, [descriptionText]);

  useEffect(() => {
    setContentView('covers');
  }, [book.id]);

  useEffect(() => {
    function updateDescriptionOverflow() {
      const measureElement = descriptionMeasureRef.current;

      if (!measureElement) {
        return;
      }

      const lineHeight = Number.parseFloat(window.getComputedStyle(measureElement).lineHeight);

      setIsDescriptionFoldable(measureElement.scrollHeight > lineHeight * 5 + 1);
    }

    updateDescriptionOverflow();
    window.addEventListener('resize', updateDescriptionOverflow);

    return () => window.removeEventListener('resize', updateDescriptionOverflow);
  }, [descriptionText]);

  function openDeleteDialog() {
    setIsDeleteDialogOpen(true);
  }

  return (
    <>
      <motion.div
        animate={{opacity: 1, scale: 1, y: 0}}
        className="space-y-12"
        exit={{opacity: 0, scale: 0.98, y: -15}}
        initial={{opacity: 0, scale: 0.98, y: 15}}
        transition={{duration: 0.3, ease: 'easeOut'}}
      >
        <div>
          <button
            className={`group mb-8 flex items-center gap-2 text-sm font-semibold transition-colors hover:text-fg-primary ${themeClasses.textSecondary}`}
            onClick={onBack}
            type="button"
          >
            <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-1" />
            {messages.common.back}
          </button>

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

            <div className="flex-1 space-y-6">
              <div>
                <h1 className="mb-2 text-3xl font-bold tracking-tight text-fg-primary md:text-4xl">
                  {book.title}
                </h1>
                <p className="text-lg font-medium text-accent">{book.author}</p>
              </div>

              <div className={`flex flex-wrap items-center gap-4 text-sm font-medium ${themeClasses.textSecondary}`}>
                <span className="flex items-center gap-1.5">
                  <Gauge className="h-4 w-4" />
                  {readingProgress} {messages.book.readingProgress}
                </span>
                <span className="flex items-center gap-1.5">
                  <Clock className="h-4 w-4" />
                  {lastRead} {messages.book.lastRead}
                </span>
                <span className="flex items-center gap-1.5">
                  <BookOpen className="h-4 w-4" />
                  {isChapterLoading ? contentLabels.loading : `${chapters.length} ${contentLabels.itemPlural}`}
                </span>
              </div>

              <div className="relative max-w-2xl">
                <p ref={descriptionContentRef} className={descriptionClassName}>
                  {descriptionText}
                </p>
                <p
                  ref={descriptionMeasureRef}
                  aria-hidden="true"
                  className={`invisible pointer-events-none absolute left-0 top-0 w-full leading-relaxed ${themeClasses.textSecondary}`}
                >
                  {descriptionText}
                </p>
                {isDescriptionFoldable ? (
                  <button
                    className="mt-2 text-xs font-semibold text-accent transition-colors hover:text-accent-strong"
                    onClick={() => setIsDescriptionExpanded((current) => !current)}
                    type="button"
                  >
                    {isDescriptionExpanded ? messages.book.collapseDescription : messages.book.expandDescription}
                  </button>
                ) : null}
              </div>

              <div className="flex flex-wrap gap-3 pt-2">
                <button
                  className={`rounded-full px-8 py-3 text-sm font-semibold ${themeClasses.primaryButton}`}
                  onClick={onStartReading}
                  type="button"
                >
                  {primaryReadingActionLabel}
                </button>
                <button
                  aria-busy={isFavoritePending}
                  className={`inline-flex items-center gap-2 rounded-full px-8 py-3 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60 ${themeClasses.secondaryButton}`}
                  disabled={isFavoritePending}
                  onClick={onToggleFavorite}
                  type="button"
                >
                  <FavoriteActionIcon className="h-4 w-4" />
                  {isFavorite ? messages.book.removeFromFavorite : messages.book.addToFavorite}
                </button>
                <button
                  aria-busy={isDeletingBook}
                  className="inline-flex items-center gap-2 rounded-full px-8 py-3 text-sm font-semibold text-danger transition-colors hover:bg-danger-soft disabled:cursor-not-allowed disabled:opacity-60"
                  disabled={isDeletingBook}
                  onClick={openDeleteDialog}
                  type="button"
                >
                  <Trash2 className="h-4 w-4" />
                  {isDeletingBook ? messages.book.deletingAction : messages.book.deleteAction}
                </button>
              </div>
              {deleteError ? <p className={`text-sm ${themeClasses.errorText}`}>{deleteError}</p> : null}
            </div>
          </div>
        </div>

        <div className="border-t border-border-subtle pt-8">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <h3 className="text-lg font-bold text-fg-primary">{contentLabels.allItems}</h3>
            <div className="flex items-center gap-2">
              {isManga ? (
                <BookContentViewToggle
                  onChange={setContentView}
                  value={contentView}
                />
              ) : null}
              {chapterError && (
                <button
                  className={`rounded-full px-4 py-2 text-xs font-semibold ${themeClasses.secondaryButton}`}
                  onClick={onRetryChapters}
                  type="button"
                >
                  {messages.common.retry}
                </button>
              )}
            </div>
          </div>

          {chapterError ? (
            <p className={`text-sm ${themeClasses.textSecondary}`}>{chapterError || contentLabels.unavailable}</p>
          ) : isChapterLoading ? (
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
      </motion.div>

      <BookDeleteDialog
        error={deleteError}
        isDeleting={isDeletingBook}
        isOpen={isDeleteDialogOpen}
        onClose={() => setIsDeleteDialogOpen(false)}
        onDelete={async (options) => onDeleteBook(options)}
      />
    </>
  );
}

function getReadingProgressLabel(book: SelectableBook) {
  if (isReadingBook(book) && book.progress > 0) {
    return `${book.progress}%`;
  }

  return messages.book.notStarted;
}

function getLastReadLabel(book: SelectableBook) {
  if (isReadingBook(book) && book.lastRead) {
    return book.lastRead;
  }

  return messages.book.neverRead;
}

function isReadingBook(book: SelectableBook): book is ReadingBook {
  return 'progress' in book && 'lastRead' in book;
}

function hasReadingProgress(book: SelectableBook) {
  return isReadingBook(book) && book.progress > 0;
}
