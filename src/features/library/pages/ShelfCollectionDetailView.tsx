import {ArrowLeft} from 'lucide-react';
import {motion} from 'motion/react';

import {LibraryBookCard} from '@/features/library/components/LibraryBookCard';
import {messages} from '@/i18n';
import {themeClasses} from '@/theme/tokens';

import type {LibraryBook, Shelf, ShelfCollectionDetail} from '../models/types';

interface ShelfCollectionDetailViewProps {
  collection: ShelfCollectionDetail;
  onBack: () => void;
  onOpenBook: (book: LibraryBook) => void;
  shelf: Shelf;
}

export function ShelfCollectionDetailView({
  collection,
  onBack,
  onOpenBook,
  shelf,
}: ShelfCollectionDetailViewProps) {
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
            {collection.bookCount} {messages.shelf.booksInCollection} · {formatCollectionSourceLabel(collection.sourceType)}
          </p>
        </div>
      </div>

      {collection.books.length === 0 ? (
        <div className={`rounded-3xl p-10 text-center ${themeClasses.panel}`}>
          <h3 className="text-xl font-semibold text-fg-primary">{messages.shelf.collectionEmptyTitle}</h3>
          <p className={`mt-3 text-sm ${themeClasses.textSecondary}`}>{messages.shelf.collectionEmptyDescription}</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-6 md:grid-cols-3 lg:grid-cols-5">
          {collection.books.map((book, index) => (
            <motion.div
              key={book.id}
              animate={{opacity: 1, y: 0}}
              initial={{opacity: 0, y: 10}}
              transition={{duration: 0.3, delay: index * 0.05}}
            >
              <LibraryBookCard book={book} index={index} onOpenBook={onOpenBook} />
            </motion.div>
          ))}
        </div>
      )}
    </motion.div>
  );
}

function formatCollectionSourceLabel(sourceType: ShelfCollectionDetail['sourceType']) {
  return sourceType === 'upload'
    ? messages.shelf.collectionSourceUploads
    : messages.shelf.collectionSourceWatched;
}
