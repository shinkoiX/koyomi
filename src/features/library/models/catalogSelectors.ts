import type {LibraryCatalog, SelectableBook} from './types';

export function findShelfById(catalog: LibraryCatalog, shelfId: string) {
  return catalog.shelves.find((shelf) => shelf.id === shelfId) ?? null;
}

export function findBookById(catalog: LibraryCatalog, bookId: string): SelectableBook | null {
  if (catalog.currentlyReading.id === bookId) {
    return catalog.currentlyReading;
  }

  return [...catalog.shelfBooks, ...catalog.recentlyAdded].find((book) => book.id === bookId) ?? null;
}
