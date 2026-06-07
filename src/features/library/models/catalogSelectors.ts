import type {LibraryCatalog, LibraryCollectionItem, SelectableBook} from './types';

const naturalTextCollator = new Intl.Collator(undefined, {
  numeric: true,
  sensitivity: 'base',
});

function compareNaturalText(left: string, right: string) {
  return naturalTextCollator.compare(left, right);
}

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

export function getShelfFavoriteBooks(catalog: LibraryCatalog, shelfId: string) {
  return catalog.favoriteBooksByShelfId[shelfId] ?? [];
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
  )
    .sort((left, right) => {
      if (left.sourceType !== right.sourceType) {
        return compareNaturalText(left.sourceType, right.sourceType);
      }

      return compareNaturalText(left.name, right.name);
    });
}

export function getAllStandaloneBooks(catalog: LibraryCatalog) {
  const standaloneBooks = Object.values(catalog.shelfStandaloneBooksByShelfId).flat();

  return standaloneBooks
    .filter((book, index, books) => books.findIndex((candidate) => candidate.id === book.id) === index)
    .sort((left, right) => compareNaturalText(left.title, right.title));
}

export function getAllFavoriteBooks(catalog: LibraryCatalog) {
  const favoriteBooks = Object.values(catalog.favoriteBooksByShelfId).flat();

  return favoriteBooks
    .filter((book, index, books) => books.findIndex((candidate) => candidate.id === book.id) === index)
    .sort((left, right) => compareNaturalText(left.title, right.title));
}

export function isFavoriteBook(catalog: LibraryCatalog, bookId: string) {
  return Object.values(catalog.favoriteBooksByShelfId).some((books) => books.some((book) => book.id === bookId));
}

export function findBookById(catalog: LibraryCatalog, bookId: string): SelectableBook | null {
  if (catalog.currentlyReading?.id === bookId) {
    return catalog.currentlyReading;
  }

  const shelfBooks = getAllBooks(catalog);

  return [...shelfBooks, ...catalog.recentlyAdded].find((book) => book.id === bookId) ?? null;
}
