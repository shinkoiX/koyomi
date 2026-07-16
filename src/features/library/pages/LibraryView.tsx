import {useMemo, useState} from 'react';

import {BookOpen} from 'lucide-react';
import {motion} from 'motion/react';

import {createCoverSlideshowPlaybackSeed} from '@/components/shared/CoverSlideshow';
import {EmptyActionCard} from '@/components/shared/EmptyActionCard';
import {LibraryBookCard} from '@/features/library/components/LibraryBookCard';
import {ShelfCollectionCard} from '@/features/library/components/ShelfCollectionCard';
import {useIncrementalVisibleItems} from '@/features/library/hooks/useIncrementalVisibleItems';
import {messages} from '@/i18n';

import type {BookCardActions, LibraryBook, LibraryCollectionItem} from '../models/types';

type LibraryGridItem =
  | {collection: LibraryCollectionItem; id: string; type: 'collection'}
  | {book: LibraryBook; id: string; type: 'book'};

interface LibraryViewProps {
  bookActions: BookCardActions;
  collections: LibraryCollectionItem[];
  books: LibraryBook[];
  hasMore: boolean;
  isLoadingMore: boolean;
  onLoadMore: () => void;
  onOpenCreateShelf: () => void;
  onOpenBook: (bookId: string) => void;
  onOpenCollection: (shelfId: string, collectionId: string) => void;
  onPrefetchBook: (bookId: string) => void;
  onPrefetchCollection: (shelfId: string, collectionId: string) => void;
}

export function LibraryView({
  bookActions,
  books,
  collections,
  hasMore: serverHasMore,
  isLoadingMore,
  onLoadMore,
  onOpenBook,
  onOpenCollection,
  onOpenCreateShelf,
  onPrefetchBook,
  onPrefetchCollection,
}: LibraryViewProps) {
  const hasContent = collections.length > 0 || books.length > 0;
  const [slideshowPlaybackSeed] = useState(createCoverSlideshowPlaybackSeed);
  const gridItems = useMemo<LibraryGridItem[]>(() => [
    ...collections.map((collection) => ({
      collection,
      id: `collection:${collection.shelfId}:${collection.id}`,
      type: 'collection' as const,
    })),
    ...books.map((book) => ({
      book,
      id: `book:${book.id}`,
      type: 'book' as const,
    })),
  ], [books, collections]);
  const gridResetKey = useMemo(() => gridItems.map((item) => item.id).join('|'), [gridItems]);
  const {
    hasMore,
    sentinelRef,
    visibleItems,
  } = useIncrementalVisibleItems({
    incrementCount: 60,
    initialCount: 30,
    isLoadingMore,
    items: gridItems,
    onLoadMore,
    resetKey: gridResetKey,
    serverHasMore,
    stateKey: 'library',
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
        <h1 className="text-3xl font-bold tracking-tight text-fg-primary">{messages.header.nav.library}</h1>
      </div>

      {hasContent ? (
        <>
          <div className="grid grid-cols-2 gap-6 md:grid-cols-3 lg:grid-cols-5">
            {visibleItems.map((item, index) => (
              <motion.div
                key={item.id}
                animate={{opacity: 1, y: 0}}
                initial={{opacity: 0, y: 10}}
                transition={{duration: 0.25, delay: index * 0.03}}
              >
                {item.type === 'collection' ? (
                  <ShelfCollectionCard
                    collection={item.collection}
                    index={index}
                    onOpenCollection={() => onOpenCollection(item.collection.shelfId, item.collection.id)}
                    onPrefetchCollection={() => (
                      onPrefetchCollection(item.collection.shelfId, item.collection.id)
                    )}
                    shelfId={item.collection.shelfId}
                    slideshowPlaybackSeed={slideshowPlaybackSeed}
                  />
                ) : (
                  <LibraryBookCard
                    actions={bookActions}
                    book={item.book}
                    index={index}
                    onOpenBook={(nextBook) => onOpenBook(nextBook.id)}
                    onPrefetchBook={(nextBook) => onPrefetchBook(nextBook.id)}
                  />
                )}
              </motion.div>
            ))}
          </div>
          {hasMore ? <div ref={sentinelRef} aria-hidden="true" className="h-1" /> : null}
        </>
      ) : (
        <EmptyActionCard
          actionLabel={messages.home.createFirstShelf}
          icon={BookOpen}
          onAction={onOpenCreateShelf}
          title={messages.library.emptyTitle}
        />
      )}
    </motion.div>
  );
}
