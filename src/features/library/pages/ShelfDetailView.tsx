import {useMemo, useState} from 'react';

import {ArrowLeft} from 'lucide-react';
import {motion} from 'motion/react';

import {createCoverSlideshowPlaybackSeed} from '@/components/shared/CoverSlideshow';
import {LibraryBookCard} from '@/features/library/components/LibraryBookCard';
import {ShelfCollectionCard} from '@/features/library/components/ShelfCollectionCard';
import {useIncrementalVisibleItems} from '@/features/library/hooks/useIncrementalVisibleItems';
import {messages} from '@/i18n';
import {themeClasses} from '@/theme/tokens';

import type {BookCardActions, LibraryBook, Shelf, ShelfCollectionSummary} from '../models/types';

type ShelfGridItem =
  | {collection: ShelfCollectionSummary; id: string; type: 'collection'}
  | {book: LibraryBook; id: string; type: 'book'};

interface ShelfDetailViewProps {
  bookActions: BookCardActions;
  collections: ShelfCollectionSummary[];
  hasMoreBooks: boolean;
  isLoadingMore: boolean;
  totalBookCount: number;
  shelf: Shelf;
  standaloneBooks: LibraryBook[];
  onBack: () => void;
  onLoadMoreBooks: () => void;
  onOpenBook: (book: LibraryBook) => void;
  onOpenCollection: (collection: ShelfCollectionSummary) => void;
  onPrefetchBook: (book: LibraryBook) => void;
  onPrefetchCollection: (collection: ShelfCollectionSummary) => void;
}

export function ShelfDetailView({
  bookActions,
  collections,
  hasMoreBooks,
  isLoadingMore,
  totalBookCount,
  shelf,
  standaloneBooks,
  onBack,
  onLoadMoreBooks,
  onOpenBook,
  onOpenCollection,
  onPrefetchBook,
  onPrefetchCollection,
}: ShelfDetailViewProps) {
  const hasContent = collections.length > 0 || standaloneBooks.length > 0;
  const [slideshowPlaybackSeed] = useState(createCoverSlideshowPlaybackSeed);
  const gridItems = useMemo<ShelfGridItem[]>(() => [
    ...collections.map((collection) => ({
      collection,
      id: `collection:${collection.id}`,
      type: 'collection' as const,
    })),
    ...standaloneBooks.map((book) => ({
      book,
      id: `book:${book.id}`,
      type: 'book' as const,
    })),
  ], [collections, standaloneBooks]);
  const gridResetKey = useMemo(() => `${shelf.id}:${gridItems.map((item) => item.id).join('|')}`, [gridItems, shelf.id]);
  const {
    hasMore,
    sentinelRef,
    visibleItems,
  } = useIncrementalVisibleItems({
    incrementCount: 60,
    initialCount: 30,
    isLoadingMore,
    items: gridItems,
    onLoadMore: onLoadMoreBooks,
    resetKey: gridResetKey,
    serverHasMore: hasMoreBooks,
    stateKey: `shelf:${shelf.id}`,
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
          <h2 className="text-2xl font-bold text-fg-primary">{shelf.name}</h2>
          <p className={`text-sm font-medium ${themeClasses.textSecondary}`}>
            {totalBookCount} {messages.shelf.booksInCollection}
          </p>
        </div>
      </div>

      {!hasContent ? (
        <div className={`rounded-3xl p-10 text-center ${themeClasses.panel}`}>
          <h3 className="text-xl font-semibold text-fg-primary">{messages.shelf.emptyTitle}</h3>
          <p className={`mt-3 text-sm ${themeClasses.textSecondary}`}>{messages.shelf.emptyDescription}</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-6 md:grid-cols-3 lg:grid-cols-5">
            {visibleItems.map((item, index) => (
              <motion.div
                key={item.id}
                animate={{opacity: 1, y: 0}}
                initial={{opacity: 0, y: 10}}
                transition={{duration: 0.3, delay: index * 0.05}}
              >
                {item.type === 'collection' ? (
                  <ShelfCollectionCard
                    collection={item.collection}
                    index={index}
                    onOpenCollection={onOpenCollection}
                    onPrefetchCollection={onPrefetchCollection}
                    shelfId={shelf.id}
                    slideshowPlaybackSeed={slideshowPlaybackSeed}
                  />
                ) : (
                  <LibraryBookCard
                    actions={bookActions}
                    book={item.book}
                    index={index}
                    onOpenBook={onOpenBook}
                    onPrefetchBook={onPrefetchBook}
                  />
                )}
              </motion.div>
            ))}
          </div>
          {hasMore ? <div ref={sentinelRef} aria-hidden="true" className="h-1" /> : null}
        </>
      )}
    </motion.div>
  );
}
