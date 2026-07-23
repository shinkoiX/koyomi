import {HorizontalScroller} from '@/components/shared/HorizontalScroller';
import {LibraryBookCard} from '@/features/library/components/LibraryBookCard';
import type {BookCardActions, ReadingBook} from '@/features/library/models/types';
import {messages} from '@/i18n';
import {themeClasses} from '@/theme/tokens';

export function HomeReadingSection({
  bookActions,
  currentlyReading,
  onContinueReading,
  onOpenBook,
  onPrefetchBook,
  recentlyReading,
}: {
  bookActions: BookCardActions;
  currentlyReading: ReadingBook | null;
  onContinueReading: (book: ReadingBook) => void;
  onOpenBook: (book: ReadingBook) => void;
  onPrefetchBook: (book: ReadingBook) => void;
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
          <div
            data-reading-card="true"
            key={book.id}
            className="w-36 shrink-0 snap-start sm:w-40 md:w-44 xl:w-48"
          >
            <ReadingCoverCard
              bookActions={bookActions}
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

function ReadingCoverCard({
  bookActions,
  book,
  onContinueReading,
  onOpenBook,
  onPrefetchBook,
}: {
  bookActions: BookCardActions;
  book: ReadingBook;
  onContinueReading: (book: ReadingBook) => void;
  onOpenBook: (book: ReadingBook) => void;
  onPrefetchBook: (book: ReadingBook) => void;
}) {
  return (
    <div className="reading-progress-card group flex h-full w-full flex-col gap-3">
      <LibraryBookCard
        actions={bookActions}
        allowHorizontalTouchScroll
        book={book}
        coverOverlay={<ReadingProgressOverlay book={book} />}
        onOpenBook={() => onOpenBook(book)}
        onOpenCover={() => onContinueReading(book)}
        onPrefetchBook={() => onPrefetchBook(book)}
        showTitle={false}
      />

      <div className="px-1 text-left">
        <h3
          className="line-clamp-2 text-sm font-semibold leading-snug text-fg-primary"
          title={book.title}
        >
          {book.title}
        </h3>
        <p className={`mt-1 line-clamp-1 text-[11px] font-medium ${themeClasses.textTertiary}`}>
          {messages.home.lastRead} {book.lastRead}
        </p>
      </div>
    </div>
  );
}

function ReadingProgressOverlay({
  book,
}: {
  book: ReadingBook;
}) {
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-overlay/70 to-transparent px-3 pb-3 pr-12 pt-8">
      <div className="mb-1.5 truncate text-left text-[11px] font-semibold text-surface">
        {book.chapter}
      </div>
      <div className="flex items-center gap-2">
        <div className="h-1 min-w-0 flex-1 overflow-hidden rounded-full bg-surface/40">
          <div className="h-full rounded-full bg-accent" style={{width: `${book.progress}%`}} />
        </div>
        <span className="shrink-0 text-[10px] font-semibold text-surface">{book.progress}%</span>
      </div>
    </div>
  );
}
