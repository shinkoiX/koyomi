import {useState} from 'react';

import {BookOpen} from 'lucide-react';
import {motion} from 'motion/react';

import {createCoverSlideshowPlaybackSeed} from '@/components/shared/CoverSlideshow';
import {EmptyActionCard} from '@/components/shared/EmptyActionCard';
import {LibraryBookCard} from '@/features/library/components/LibraryBookCard';
import {ShelfCollectionCard} from '@/features/library/components/ShelfCollectionCard';
import {messages} from '@/i18n';

import type {LibraryBook, LibraryCollectionItem} from '../models/types';

interface LibraryViewProps {
  collections: LibraryCollectionItem[];
  books: LibraryBook[];
  onOpenCreateShelf: () => void;
  onOpenBook: (bookId: string) => void;
  onOpenCollection: (shelfId: string, collectionId: string) => void;
}

export function LibraryView({
  books,
  collections,
  onOpenBook,
  onOpenCollection,
  onOpenCreateShelf,
}: LibraryViewProps) {
  const hasContent = collections.length > 0 || books.length > 0;
  const [slideshowPlaybackSeed] = useState(createCoverSlideshowPlaybackSeed);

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
        <div className="grid grid-cols-2 gap-6 md:grid-cols-3 lg:grid-cols-5">
          {collections.map((collection, index) => (
            <motion.div
              key={`${collection.shelfId}:${collection.id}`}
              animate={{opacity: 1, y: 0}}
              initial={{opacity: 0, y: 10}}
              transition={{duration: 0.25, delay: index * 0.03}}
            >
              <ShelfCollectionCard
                collection={collection}
                index={index}
                onOpenCollection={() => onOpenCollection(collection.shelfId, collection.id)}
                shelfId={collection.shelfId}
                slideshowPlaybackSeed={slideshowPlaybackSeed}
              />
            </motion.div>
          ))}
          {books.map((book, index) => (
            <motion.div
              key={book.id}
              animate={{opacity: 1, y: 0}}
              initial={{opacity: 0, y: 10}}
              transition={{duration: 0.25, delay: (collections.length + index) * 0.03}}
            >
              <LibraryBookCard book={book} index={index} onOpenBook={(nextBook) => onOpenBook(nextBook.id)} />
            </motion.div>
          ))}
        </div>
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
