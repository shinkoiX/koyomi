import {useMemo} from 'react';

import {ArrowLeft} from 'lucide-react';
import {motion} from 'motion/react';

import {LibraryBookCard} from '@/features/library/components/LibraryBookCard';
import {useIncrementalVisibleItems} from '@/features/library/hooks/useIncrementalVisibleItems';
import {messages} from '@/i18n';
import {themeClasses} from '@/theme/tokens';

import type {BookCardActions, LibraryBook, Shelf, ShelfCollectionDetail} from '../models/types';

interface ShelfCollectionDetailViewProps {
  bookActions: BookCardActions;
  collection: ShelfCollectionDetail;
  onBack: () => void;
  onOpenBook: (book: LibraryBook) => void;
  onPrefetchBook: (book: LibraryBook) => void;
  shelf: Shelf;
}

export function ShelfCollectionDetailView({
  bookActions,
  collection,
  onBack,
  onOpenBook,
  onPrefetchBook,
  shelf,
}: ShelfCollectionDetailViewProps) {
  const bookResetKey = useMemo(
    () => `${shelf.id}:${collection.id}:${collection.books.map((book) => book.id).join('|')}`,
    [collection.books, collection.id, shelf.id],
  );
  const {
    hasMore,
    sentinelRef,
    visibleItems: visibleBooks,
  } = useIncrementalVisibleItems({
    incrementCount: 60,
    initialCount: 60,
    items: collection.books,
    resetKey: bookResetKey,
    stateKey: `collection:${shelf.id}:${collection.id}`,
  });

  return (
    <motion.div
      animate={{opacity: 1, scale: 1, y: 0}}
      className="space-y-8"
      exit={{opacity: 0, scale: 0.98, y: -10}}
      initial={{opacity: 0, scale: 0.98, y: 10}}
      transition={{duration: 0.3, ease: 'easeOut'}}
    >
      <div className="mb-10 flex items-center gap-4">
        <button
          className={`-ml-2 rounded-full p-2 transition-colors hover:bg-surface-muted hover:text-fg-primary ${themeClasses.textTertiary}`}
          onClick={onBack}
          type="button"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>

        <div>
          <p className={`text-sm font-medium ${themeClasses.textSecondary}`}>{shelf.name}</p>
          <h2 className="text-2xl font-bold text-fg-primary">{collection.name}</h2>
          <p className={`text-sm font-medium ${themeClasses.textSecondary}`}>
            {collection.bookCount} {messages.shelf.booksInCollection}
          </p>
        </div>
      </div>

      {collection.books.length === 0 ? (
        <div className={`rounded-3xl p-10 text-center ${themeClasses.panel}`}>
          <h3 className="text-xl font-semibold text-fg-primary">{messages.shelf.collectionEmptyTitle}</h3>
          <p className={`mt-3 text-sm ${themeClasses.textSecondary}`}>{messages.shelf.collectionEmptyDescription}</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-6 md:grid-cols-3 lg:grid-cols-5">
            {visibleBooks.map((book, index) => (
              <motion.div
                key={book.id}
                animate={{opacity: 1, y: 0}}
                initial={{opacity: 0, y: 10}}
                transition={{duration: 0.3, delay: index * 0.05}}
              >
                <LibraryBookCard
                  actions={bookActions}
                  book={book}
                  index={index}
                  onOpenBook={onOpenBook}
                  onPrefetchBook={onPrefetchBook}
                />
              </motion.div>
            ))}
          </div>
          {hasMore ? <div ref={sentinelRef} aria-hidden="true" className="h-1" /> : null}
        </>
      )}
    </motion.div>
  );
}
