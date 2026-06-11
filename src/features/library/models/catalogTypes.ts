import type {
  ReadingBook,
  RecentBook,
  ShelfBooksByShelfId,
} from './bookTypes';
import type {
  Shelf,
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
