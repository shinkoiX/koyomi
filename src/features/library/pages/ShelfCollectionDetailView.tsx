import type {ReactNode} from 'react';

import {ArrowLeft} from 'lucide-react';

import {CollectionGrid} from '@/features/library/components/CollectionGrid';
import {LibraryBookCard} from '@/features/library/components/LibraryBookCard';
import {messages} from '@/i18n';
import {themeClasses} from '@/theme/tokens';

import type {BookCardActions, LibraryBook, Shelf, ShelfCollectionDetail} from '../models/types';

interface ShelfCollectionDetailViewProps {
  bookActions: BookCardActions;
  children?: ReactNode;
  collection: ShelfCollectionDetail;
  onBack: () => void;
  onOpenBook: (book: LibraryBook) => void;
  onPrefetchBook: (book: LibraryBook) => void;
  shelf: Shelf;
}

export function ShelfCollectionDetailView({
  bookActions,
  children,
  collection,
  onBack,
  onOpenBook,
  onPrefetchBook,
  shelf,
}: ShelfCollectionDetailViewProps) {
  return (
    <div className="space-y-8">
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
            {collection.bookCount} {children || shelf.bookType === 'Manga' ? messages.book.volumes : messages.shelf.booksInCollection}
          </p>
        </div>
      </div>

      {children || (
        <CollectionGrid
          items={collection.books}
          stateKey={`collection:${shelf.id}:${collection.id}`}
          renderItem={(book, index) => (
            <LibraryBookCard
              actions={bookActions}
              book={book}
              seriesTitle={collection.name}
              index={index}
              onOpenBook={onOpenBook}
              onPrefetchBook={onPrefetchBook}
            />
          )}
        />
      )}
    </div>
  );
}
