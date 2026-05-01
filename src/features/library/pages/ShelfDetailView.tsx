import {useState} from 'react';

import {ArrowLeft} from 'lucide-react';
import {motion} from 'motion/react';

import {createCoverSlideshowPlaybackSeed} from '@/components/shared/CoverSlideshow';
import {LibraryBookCard} from '@/features/library/components/LibraryBookCard';
import {ShelfCollectionCard} from '@/features/library/components/ShelfCollectionCard';
import {messages} from '@/i18n';
import {themeClasses} from '@/theme/tokens';

import type {LibraryBook, Shelf, ShelfCollectionSummary} from '../models/types';

interface ShelfDetailViewProps {
  collections: ShelfCollectionSummary[];
  totalBookCount: number;
  shelf: Shelf;
  standaloneBooks: LibraryBook[];
  onBack: () => void;
  onOpenBook: (book: LibraryBook) => void;
  onOpenCollection: (collection: ShelfCollectionSummary) => void;
}

export function ShelfDetailView({
  collections,
  totalBookCount,
  shelf,
  standaloneBooks,
  onBack,
  onOpenBook,
  onOpenCollection,
}: ShelfDetailViewProps) {
  const hasContent = collections.length > 0 || standaloneBooks.length > 0;
  const [slideshowPlaybackSeed] = useState(createCoverSlideshowPlaybackSeed);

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
        <div className="grid grid-cols-2 gap-6 md:grid-cols-3 lg:grid-cols-5">
          {collections.map((collection, index) => (
            <motion.div
              key={collection.id}
              animate={{opacity: 1, y: 0}}
              initial={{opacity: 0, y: 10}}
              transition={{duration: 0.3, delay: index * 0.05}}
            >
              <ShelfCollectionCard
                collection={collection}
                index={index}
                onOpenCollection={onOpenCollection}
                shelfId={shelf.id}
                slideshowPlaybackSeed={slideshowPlaybackSeed}
              />
            </motion.div>
          ))}
          {standaloneBooks.map((book, index) => (
            <motion.div
              key={book.id}
              animate={{opacity: 1, y: 0}}
              initial={{opacity: 0, y: 10}}
              transition={{duration: 0.3, delay: (collections.length + index) * 0.05}}
            >
              <LibraryBookCard
                book={book}
                index={collections.length + index}
                onOpenBook={onOpenBook}
              />
            </motion.div>
          ))}
        </div>
      )}
    </motion.div>
  );
}
