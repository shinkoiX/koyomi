import {
  listCatalogBooks,
  listRecentCatalogBooks,
} from './books/catalogBookRepository.js';
import {getCurrentlyReadingBook, getRecentlyReadingBooks, toProgressAwareBookRecord} from './catalog/catalogReadingBooks.js';
import {buildShelfCollectionView, stripCollectionBooks} from './catalog/shelfCollections.js';
import {listFavoriteBooksByShelfId} from './library/favoriteBookRepository.js';
import {listRecentReadingProgress} from './library/readingProgressRepository.js';
import {getShelfById, listShelves} from './library/shelfRepository.js';
import type {
  LibraryCatalogPayload,
  ShelfCollectionDetailRecord,
} from './types.js';

export function getLibraryCatalog(): LibraryCatalogPayload {
  const shelves = listShelves();
  const books = listCatalogBooks();
  const shelfBooksByShelfId = Object.fromEntries(shelves.map((shelf) => [shelf.id, []])) as LibraryCatalogPayload['shelfBooksByShelfId'];
  const shelfCollectionsByShelfId = Object.fromEntries(
    shelves.map((shelf) => [shelf.id, []]),
  ) as LibraryCatalogPayload['shelfCollectionsByShelfId'];
  const shelfStandaloneBooksByShelfId = Object.fromEntries(
    shelves.map((shelf) => [shelf.id, []]),
  ) as LibraryCatalogPayload['shelfStandaloneBooksByShelfId'];
  const recentProgress = listRecentReadingProgress(20);
  const progressByBookId = new Map(recentProgress.map((progress) => [progress.bookId, progress]));
  const favoriteBooksByShelfId = listFavoriteBooksByShelfId();

  for (const book of books) {
    shelfBooksByShelfId[book.shelfId]?.push(toProgressAwareBookRecord(book, progressByBookId.get(book.id) ?? null));
  }

  for (const shelf of shelves) {
    const collectionView = buildShelfCollectionView(
      shelf,
      books.filter((book) => book.shelfId === shelf.id),
      progressByBookId,
    );

    shelfCollectionsByShelfId[shelf.id] = collectionView.collections.map(stripCollectionBooks);
    shelfStandaloneBooksByShelfId[shelf.id] = collectionView.standaloneBooks;
  }

  return {
    currentlyReading: getCurrentlyReadingBook(recentProgress),
    favoriteBooksByShelfId: Object.fromEntries(
      shelves.map((shelf) => [shelf.id, favoriteBooksByShelfId.get(shelf.id) ?? []]),
    ),
    recentlyReading: getRecentlyReadingBooks(recentProgress, 5),
    recentlyAdded: listRecentCatalogBooks(8).map((book) => ({
      id: book.id,
      title: book.title,
      author: book.author,
      cover: book.cover,
      coverThumbnail: book.coverThumbnail,
      description: book.description,
      publisher: book.publisher,
      language: book.language,
      publishedAt: book.publishedAt,
      isbn: book.isbn,
      subjects: book.subjects,
      added: book.added,
    })),
    shelfCollectionsByShelfId,
    shelfBooksByShelfId,
    shelfStandaloneBooksByShelfId,
    shelves,
  };
}

export function getShelfCollectionDetail(
  shelfId: string,
  collectionId: string,
): ShelfCollectionDetailRecord | null {
  const shelf = getShelfById(shelfId);

  if (!shelf) {
    return null;
  }

  const collectionView = buildShelfCollectionView(
    shelf,
    listCatalogBooks().filter((book) => book.shelfId === shelf.id),
    new Map(),
  );

  return collectionView.collectionById.get(collectionId) ?? null;
}
