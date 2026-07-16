import {useEffect, useMemo, useState} from 'react';

import {Heart} from 'lucide-react';

import {EmptyActionCard} from '@/components/shared/EmptyActionCard';
import {CatalogGridItem} from '@/features/library/components/CatalogGridItem';
import {LibraryBookCard} from '@/features/library/components/LibraryBookCard';
import {useIncrementalVisibleItems} from '@/features/library/hooks/useIncrementalVisibleItems';
import {messages} from '@/i18n';

import type {BookCardActions, LibraryBook} from '../models/types';

interface FavoriteViewProps {
  bookActions: BookCardActions;
  books: LibraryBook[];
  hasMore: boolean;
  isLoadingMore: boolean;
  onLoadMore: () => void;
  onOpenBook: (bookId: string) => void;
  onOpenLibrary: () => void;
  onPrefetchBook: (bookId: string) => void;
}

export function FavoriteView({
  bookActions,
  books,
  hasMore: serverHasMore,
  isLoadingMore,
  onLoadMore,
  onOpenBook,
  onOpenLibrary,
  onPrefetchBook,
}: FavoriteViewProps) {
  const [optimisticallyRemovedBookIds, setOptimisticallyRemovedBookIds] = useState<ReadonlySet<string>>(
    () => new Set(),
  );
  const visibleFavoriteBooks = useMemo(
    () => books.filter((book) => !optimisticallyRemovedBookIds.has(book.id)),
    [books, optimisticallyRemovedBookIds],
  );
  const optimisticBookActions = useMemo<BookCardActions>(() => ({
    ...bookActions,
    async onToggleFavorite(book) {
      if (!book.isFavorite) {
        await bookActions.onToggleFavorite(book);
        return;
      }

      setOptimisticallyRemovedBookIds((current) => new Set(current).add(book.id));

      try {
        await bookActions.onToggleFavorite(book);
      } catch (error) {
        setOptimisticallyRemovedBookIds((current) => {
          const next = new Set(current);
          next.delete(book.id);
          return next;
        });
        throw error;
      }
    },
  }), [bookActions]);
  const hasContent = visibleFavoriteBooks.length > 0;
  const gridResetKey = useMemo(
    () => visibleFavoriteBooks.map((book) => book.id).join('|'),
    [visibleFavoriteBooks],
  );

  useEffect(() => {
    setOptimisticallyRemovedBookIds((current) => {
      const next = new Set(
        [...current].filter((bookId) => books.some((book) => book.id === bookId)),
      );

      return next.size === current.size ? current : next;
    });
  }, [books]);

  const {
    hasMore,
    sentinelRef,
    visibleItems: visibleBooks,
  } = useIncrementalVisibleItems({
    incrementCount: 60,
    initialCount: 30,
    isLoadingMore,
    items: visibleFavoriteBooks,
    onLoadMore,
    resetKey: gridResetKey,
    serverHasMore,
    stateKey: 'favorites',
  });

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight text-fg-primary">{messages.header.nav.favorite}</h1>
      </div>

      {hasContent ? (
        <>
          <div className="grid grid-cols-2 gap-6 md:grid-cols-3 lg:grid-cols-5">
            {visibleBooks.map((book, index) => (
              <CatalogGridItem key={book.id} index={index}>
                <LibraryBookCard
                  actions={optimisticBookActions}
                  book={book}
                  index={index}
                  onOpenBook={(nextBook) => onOpenBook(nextBook.id)}
                  onPrefetchBook={(nextBook) => onPrefetchBook(nextBook.id)}
                />
              </CatalogGridItem>
            ))}
          </div>
          {hasMore ? <div ref={sentinelRef} aria-hidden="true" className="h-1" /> : null}
        </>
      ) : (
        <EmptyActionCard
          actionLabel={messages.header.nav.library}
          icon={Heart}
          onAction={onOpenLibrary}
          title={messages.favorite.emptyTitle}
        />
      )}
    </div>
  );
}
