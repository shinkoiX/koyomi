import {useMemo} from 'react';

import {Heart} from 'lucide-react';
import {motion} from 'motion/react';

import {EmptyActionCard} from '@/components/shared/EmptyActionCard';
import {LibraryBookCard} from '@/features/library/components/LibraryBookCard';
import {useIncrementalVisibleItems} from '@/features/library/hooks/useIncrementalVisibleItems';
import {messages} from '@/i18n';

import type {LibraryBook} from '../models/types';

interface FavoriteViewProps {
  books: LibraryBook[];
  hasMore: boolean;
  isLoadingMore: boolean;
  onLoadMore: () => void;
  onOpenBook: (bookId: string) => void;
  onOpenLibrary: () => void;
}

export function FavoriteView({
  books,
  hasMore: serverHasMore,
  isLoadingMore,
  onLoadMore,
  onOpenBook,
  onOpenLibrary,
}: FavoriteViewProps) {
  const hasContent = books.length > 0;
  const gridResetKey = useMemo(() => books.map((book) => book.id).join('|'), [books]);
  const {
    hasMore,
    sentinelRef,
    visibleItems: visibleBooks,
  } = useIncrementalVisibleItems({
    incrementCount: 60,
    initialCount: 30,
    isLoadingMore,
    items: books,
    onLoadMore,
    resetKey: gridResetKey,
    serverHasMore,
  });

  return (
    <motion.div
      animate={{opacity: 1, y: 0}}
      className="space-y-8"
      exit={{opacity: 0, y: -12}}
      initial={{opacity: 0, y: 12}}
      transition={{duration: 0.3, ease: 'easeOut'}}
    >
      <div className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight text-fg-primary">{messages.header.nav.favorite}</h1>
      </div>

      {hasContent ? (
        <>
          <div className="grid grid-cols-2 gap-6 md:grid-cols-3 lg:grid-cols-5">
            {visibleBooks.map((book, index) => (
              <motion.div
                key={book.id}
                animate={{opacity: 1, y: 0}}
                initial={{opacity: 0, y: 10}}
                transition={{duration: 0.25, delay: index * 0.03}}
              >
                <LibraryBookCard
                  book={book}
                  index={index}
                  onOpenBook={(nextBook) => onOpenBook(nextBook.id)}
                />
              </motion.div>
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
    </motion.div>
  );
}
