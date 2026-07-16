import {CoverImage} from '@/components/shared/CoverImage';
import {HorizontalScroller} from '@/components/shared/HorizontalScroller';
import {BookCompletionBadge} from '@/features/library/components/BookCompletionBadge';
import type {ReadingBook, RecentBook} from '@/features/library/models/types';
import {selectBookListCover} from '@/features/library/models/coverPresentation';
import {messages} from '@/i18n';
import {themeClasses} from '@/theme/tokens';

export function HomeReadingSection({
  currentlyReading,
  onContinueReading,
  onOpenBook,
  onPrefetchBook,
  recentlyReading,
}: {
  currentlyReading: ReadingBook | null;
  onContinueReading: (book: ReadingBook) => void;
  onOpenBook: (book: RecentBook | ReadingBook) => void;
  onPrefetchBook: (book: RecentBook | ReadingBook) => void;
  recentlyReading: ReadingBook[];
}) {
  const books = recentlyReading.length > 0
    ? recentlyReading
    : currentlyReading
      ? [currentlyReading]
      : [];

  if (books.length === 0) {
    return null;
  }

  return (
    <section>
      <h2 className="mb-6 text-sm font-bold text-fg-primary">{messages.home.currentlyReading}</h2>
      <HorizontalScroller
        ariaLabelPrefix={messages.home.currentlyReading}
        itemSelector="[data-reading-card='true']"
        scrollMode="item"
      >
        {books.map((book) => (
          <div data-reading-card="true" key={book.id} className="w-full shrink-0 snap-start">
            <ReadingProgressCard
              book={book}
              onContinueReading={onContinueReading}
              onOpenBook={onOpenBook}
              onPrefetchBook={onPrefetchBook}
            />
          </div>
        ))}
      </HorizontalScroller>
    </section>
  );
}

function ReadingProgressCard({
  book,
  onContinueReading,
  onOpenBook,
  onPrefetchBook,
}: {
  book: ReadingBook;
  onContinueReading: (book: ReadingBook) => void;
  onOpenBook: (book: ReadingBook) => void;
  onPrefetchBook: (book: ReadingBook) => void;
}) {
  return (
    <div
      className={`reading-progress-card group flex w-full cursor-pointer flex-col items-start justify-between gap-6 rounded-2xl p-6 text-left transition-shadow hover:shadow-md md:flex-row md:items-center md:gap-8 md:p-8 ${themeClasses.panel}`}
      onFocus={() => onPrefetchBook(book)}
      onClick={() => onOpenBook(book)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          onOpenBook(book);
        }
      }}
      onPointerEnter={() => onPrefetchBook(book)}
      onTouchStart={() => onPrefetchBook(book)}
      role="button"
      tabIndex={0}
    >
      <div className="flex w-full max-w-2xl items-center gap-5 md:gap-6">
        <div className="relative w-20 shrink-0 sm:w-24 md:w-28">
          <div className="cover-hover-content relative">
            <CoverImage
              cover={selectBookListCover(book)}
              imageClassName="aspect-[2/3] w-full rounded-lg border border-border-subtle object-cover shadow-sm"
              loading="eager"
              title={book.title}
            />
            {book.isCompleted ? (
              <BookCompletionBadge className="pointer-events-none absolute left-2 top-2 z-10" />
            ) : null}
          </div>
        </div>

        <div className="min-w-0 flex-1 space-y-4">
          <div>
            <h3
              className="mb-1 line-clamp-3 break-words text-xl font-bold leading-tight text-fg-primary transition-colors group-hover:text-accent sm:text-2xl md:text-3xl"
              title={book.title}
            >
              {book.title}
            </h3>
            <p className={`line-clamp-1 break-words text-sm font-medium ${themeClasses.textSecondary}`}>
              {book.author}
            </p>
          </div>

          <div className="space-y-2.5 pt-2">
            <div className={`grid grid-cols-[minmax(0,1fr)_auto] gap-3 text-xs font-semibold ${themeClasses.textSecondary}`}>
              <span className="line-clamp-2 break-words">{book.chapter}</span>
              <span className="shrink-0 text-accent">{book.progress}%</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
              <div className="h-full rounded-full bg-accent" style={{width: `${book.progress}%`}} />
            </div>
            <p className={`pt-1 text-[11px] font-medium ${themeClasses.textTertiary}`}>
              {messages.home.lastRead} {book.lastRead}
            </p>
          </div>
        </div>
      </div>

      <button
        className={`w-full rounded-full px-8 py-3.5 text-center text-sm font-semibold md:w-auto ${themeClasses.primaryButton}`}
        onClick={(event) => {
          event.stopPropagation();
          onContinueReading(book);
        }}
        type="button"
      >
        {messages.home.continueReading}
      </button>
    </div>
  );
}
