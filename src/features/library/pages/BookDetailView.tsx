import {ArrowLeft, BookOpen, Clock, Gauge, Heart, HeartOff} from 'lucide-react';
import {motion} from 'motion/react';

import {CoverImage} from '@/components/shared/CoverImage';
import {messages} from '@/i18n';
import {themeClasses} from '@/theme/tokens';

import type {BookChapter, ReadingBook, SelectableBook} from '../models/types';

interface BookDetailViewProps {
  book: SelectableBook;
  chapters: BookChapter[];
  chapterError: string | null;
  isChapterLoading: boolean;
  isFavorite: boolean;
  isFavoritePending: boolean;
  onBack: () => void;
  onSelectChapter: (chapterId: string) => void;
  onStartReading: () => void;
  onRetryChapters: () => void;
  onToggleFavorite: () => void;
}

export function BookDetailView({
  book,
  chapters,
  chapterError,
  isChapterLoading,
  isFavorite,
  isFavoritePending,
  onBack,
  onRetryChapters,
  onSelectChapter,
  onStartReading,
  onToggleFavorite,
}: BookDetailViewProps) {
  const readingProgress = getReadingProgressLabel(book);
  const lastRead = getLastReadLabel(book);
  const primaryReadingActionLabel = hasReadingProgress(book)
    ? messages.book.continueReading
    : messages.book.startReading;
  const FavoriteActionIcon = isFavorite ? HeartOff : Heart;

  return (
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
          <CoverImage
            cover={book.cover}
            imageClassName="aspect-[2/3] w-40 shrink-0 rounded-xl border border-border-subtle object-cover shadow-lg md:w-56"
            title={book.title}
          />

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
                {isChapterLoading ? messages.book.chaptersLoading : `${chapters.length} ${messages.book.chapters}`}
              </span>
            </div>

            <p className={`max-w-2xl leading-relaxed ${themeClasses.textSecondary}`}>
              {book.description ??
                messages.book.defaultDescription}
            </p>

            <div className="flex gap-4 pt-2">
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
            </div>
          </div>
        </div>
      </div>

      <div className="border-t border-border-subtle pt-8">
        <div className="mb-6 flex items-center justify-between gap-4">
          <h3 className="text-lg font-bold text-fg-primary">{messages.book.allChapters}</h3>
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

        {chapterError ? (
          <p className={`text-sm ${themeClasses.textSecondary}`}>{chapterError || messages.book.chaptersUnavailable}</p>
        ) : isChapterLoading ? (
          <p className={`text-sm ${themeClasses.textSecondary}`}>{messages.book.chaptersLoading}</p>
        ) : (
          <div className="grid grid-cols-1 gap-x-8 md:grid-cols-2">
            {chapters.map((chapter, index) => (
              <motion.button
                key={chapter.id}
                animate={{opacity: 1, y: 0}}
                className="group -mx-4 mb-1 flex w-[calc(100%+2rem)] flex-col items-start rounded-xl border-b border-border-subtle px-4 py-4 text-left transition-colors hover:bg-surface-muted md:mx-0 md:w-full"
                initial={{opacity: 0, y: 10}}
                onClick={() => onSelectChapter(chapter.id)}
                transition={{duration: 0.25, delay: Math.min(index, 12) * 0.025}}
                type="button"
              >
                <span className={`text-sm font-medium ${themeClasses.textSecondary}`}>
                  {messages.book.chapterLabel} {String(chapter.order).padStart(2, '0')}
                </span>
                <span className="mt-1 line-clamp-2 font-semibold leading-snug text-fg-primary transition-colors group-hover:text-accent">
                  {chapter.title}
                </span>
              </motion.button>
            ))}
          </div>
        )}
      </div>
    </motion.div>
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
