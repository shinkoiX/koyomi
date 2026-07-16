import {CoverImage} from '@/components/shared/CoverImage';
import {selectBookListCover} from '@/features/library/models/coverPresentation';
import type {BookSearchResult} from '@/features/library/models/types';
import {messages} from '@/i18n';

interface BookSearchResultsProps {
  error: string | null;
  isLoading: boolean;
  itemClassName: string;
  results: BookSearchResult[];
  variant: 'desktop' | 'mobile';
  onOpenBook: (bookId: string) => void;
  onPrefetchBook: (bookId: string) => void;
}

export function BookSearchResults({
  error,
  isLoading,
  itemClassName,
  onOpenBook,
  onPrefetchBook,
  results,
  variant,
}: BookSearchResultsProps) {
  if (isLoading) {
    return <p className="px-4 py-5 text-sm text-fg-secondary">{messages.header.searchLoading}</p>;
  }

  if (error) {
    return <p className="px-4 py-5 text-sm text-danger">{error}</p>;
  }

  if (results.length === 0) {
    return <p className="px-4 py-5 text-sm text-fg-secondary">{messages.header.searchEmpty}</p>;
  }

  return (
    <div className={variant === 'desktop' ? 'max-h-96 overflow-y-auto py-2' : 'space-y-1 pb-[calc(env(safe-area-inset-bottom)+1rem)]'}>
      {results.map((book) => (
        <button
          className={itemClassName}
          key={book.id}
          onFocus={() => onPrefetchBook(book.id)}
          onClick={() => onOpenBook(book.id)}
          onPointerEnter={() => onPrefetchBook(book.id)}
          onTouchStart={() => onPrefetchBook(book.id)}
          type="button"
        >
          <div className={variant === 'desktop'
            ? 'h-14 w-10 shrink-0 overflow-hidden rounded-md border border-border-subtle bg-surface-muted'
            : 'h-20 w-14 shrink-0 overflow-hidden rounded-md border border-border-subtle bg-surface-muted'}
          >
            <CoverImage
              cover={selectBookListCover(book)}
              imageClassName="h-full w-full object-cover"
              title={book.title}
            />
          </div>
          <div className="min-w-0">
            <p className={variant === 'desktop'
              ? 'truncate text-sm font-semibold text-fg-primary'
              : 'line-clamp-2 text-sm font-semibold leading-snug text-fg-primary'}
            >
              {book.title}
            </p>
            <p className={variant === 'desktop'
              ? 'truncate text-xs font-medium text-fg-secondary'
              : 'mt-1 truncate text-xs font-medium text-fg-secondary'}
            >
              {book.author}
            </p>
          </div>
        </button>
      ))}
    </div>
  );
}
