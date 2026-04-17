import type {LibraryCatalog, SelectableBook} from './types';

export function findShelfById(catalog: LibraryCatalog, shelfId: string) {
  return catalog.shelves.find((shelf) => shelf.id === shelfId) ?? null;
}

export function getShelfBooks(catalog: LibraryCatalog, shelfId: string) {
  return catalog.shelfBooksByShelfId[shelfId] ?? [];
}

export function getShelfCollections(catalog: LibraryCatalog, shelfId: string) {
  return catalog.shelfCollectionsByShelfId[shelfId] ?? [];
}

export function getShelfStandaloneBooks(catalog: LibraryCatalog, shelfId: string) {
  return catalog.shelfStandaloneBooksByShelfId[shelfId] ?? [];
}

export function getShelfBookCount(catalog: LibraryCatalog, shelfId: string) {
  return getShelfBooks(catalog, shelfId).length;
}

export function findBookById(catalog: LibraryCatalog, bookId: string): SelectableBook | null {
  if (catalog.currentlyReading.id === bookId) {
    return catalog.currentlyReading;
  }

  const shelfBooks = Object.values(catalog.shelfBooksByShelfId).flat();

  return [...shelfBooks, ...catalog.recentlyAdded].find((book) => book.id === bookId) ?? null;
}
