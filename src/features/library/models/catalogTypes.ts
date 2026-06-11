import type {
  LibraryBook,
  ReadingBook,
  RecentBook,
  ShelfBooksByShelfId,
} from './bookTypes';
import type {
  Shelf,
  ShelfCard,
  ShelfCollectionSummary,
  ShelfCollectionsByShelfId,
} from './shelfTypes';

export interface LibraryCatalog {
  shelves: Shelf[];
  shelfBooksByShelfId: ShelfBooksByShelfId;
  shelfCollectionsByShelfId: ShelfCollectionsByShelfId;
  shelfStandaloneBooksByShelfId: ShelfBooksByShelfId;
  favoriteBooksByShelfId: ShelfBooksByShelfId;
  recentlyAdded: RecentBook[];
  currentlyReading: ReadingBook | null;
  recentlyReading: ReadingBook[];
}

export interface LibraryCatalogPayload {
  shelves: Shelf[];
  shelfBooksByShelfId: ShelfBooksByShelfId;
  shelfCollectionsByShelfId: ShelfCollectionsByShelfId;
  shelfStandaloneBooksByShelfId: ShelfBooksByShelfId;
  currentlyReading: ReadingBook | null;
  favoriteBooksByShelfId: ShelfBooksByShelfId;
  recentlyReading: ReadingBook[];
  recentlyAdded: RecentBook[];
}

export interface HomeCatalogPayload {
  shelves: ShelfCard[];
  currentlyReading: ReadingBook | null;
  recentlyReading: ReadingBook[];
  recentlyAdded: RecentBook[];
}

export interface PaginatedCatalogPayload<T> {
  items: T[];
  totalCount: number;
  offset: number;
  limit: number;
  hasMore: boolean;
}

export type LibraryCatalogItem =
  | {type: 'collection'; collection: ShelfCollectionSummary & {shelfId: string}}
  | {type: 'book'; book: LibraryBook};

export interface ShelfCatalogPayload {
  shelf: Shelf;
  collections: ShelfCollectionSummary[];
  books: PaginatedCatalogPayload<LibraryBook>;
  totalBookCount: number;
}

export interface BookDetailPayload {
  book: LibraryBook;
  isFavorite: boolean;
}
