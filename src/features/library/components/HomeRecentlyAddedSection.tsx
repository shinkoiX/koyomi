import {CoverImage} from '@/components/shared/CoverImage';
import type {RecentBook} from '@/features/library/models/types';
import {selectBookListCover} from '@/features/library/models/coverPresentation';
import {messages} from '@/i18n';
import {themeClasses} from '@/theme/tokens';

export function HomeRecentlyAddedSection({
  books,
  onOpenBook,
  onPrefetchBook,
}: {
  books: RecentBook[];
  onOpenBook: (book: RecentBook) => void;
  onPrefetchBook: (book: RecentBook) => void;
}) {
  return (
    <section>
      <h2 className="mb-6 text-sm font-bold text-fg-primary">{messages.home.recentlyAdded}</h2>
      <div className="flex flex-col">
        {books.map((book, index) => (
          <button
            key={book.id}
            className="group -mx-4 flex cursor-pointer items-center gap-4 rounded-xl border-b border-border-subtle px-4 py-4 text-left transition-colors hover:bg-surface-muted"
            onFocus={() => onPrefetchBook(book)}
            onClick={() => onOpenBook(book)}
            onPointerEnter={() => onPrefetchBook(book)}
            onTouchStart={() => onPrefetchBook(book)}
            type="button"
          >
            <CoverImage
              cover={selectBookListCover(book)}
              fetchPriority={index < 4 ? 'high' : 'auto'}
              imageClassName="aspect-[2/3] w-12 rounded border border-border-subtle object-cover shadow-sm"
              loading={index < 4 ? 'eager' : 'lazy'}
              title={book.title}
            />
            <div className="min-w-0 flex-1">
              <h4
                className="line-clamp-2 break-words font-semibold leading-snug text-fg-primary transition-colors group-hover:text-accent"
                title={book.title}
              >
                {book.title}
              </h4>
              <p className={`line-clamp-1 break-words text-sm font-medium ${themeClasses.textSecondary}`}>
                {book.author}
              </p>
            </div>
            <span
              className={`shrink-0 rounded-md px-2.5 py-1 text-xs font-semibold ${themeClasses.panelMuted} ${themeClasses.textTertiary}`}
            >
              {book.added}
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}
