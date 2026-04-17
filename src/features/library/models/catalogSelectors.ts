import type {LibraryCatalog, LibraryCollectionItem, SelectableBook} from './types';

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

export function getAllBooks(catalog: LibraryCatalog) {
  const allBooks = Object.values(catalog.shelfBooksByShelfId).flat();

  return allBooks.filter((book, index, books) => books.findIndex((candidate) => candidate.id === book.id) === index);
}

export function getAllCollections(catalog: LibraryCatalog): LibraryCollectionItem[] {
  return Object.entries(catalog.shelfCollectionsByShelfId).flatMap(([shelfId, collections]) =>
    collections.map((collection) => ({
      ...collection,
      shelfId,
    })),
  );
}

export function getAllStandaloneBooks(catalog: LibraryCatalog) {
  const standaloneBooks = Object.values(catalog.shelfStandaloneBooksByShelfId).flat();

  return standaloneBooks.filter((book, index, books) => books.findIndex((candidate) => candidate.id === book.id) === index);
}

export function findBookById(catalog: LibraryCatalog, bookId: string): SelectableBook | null {
  if (catalog.currentlyReading.id === bookId) {
    return catalog.currentlyReading;
  }

  const shelfBooks = getAllBooks(catalog);

  return [...shelfBooks, ...catalog.recentlyAdded].find((book) => book.id === bookId) ?? null;
}
