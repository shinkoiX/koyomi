import {getCatalogBookById, listRecentCatalogBooks} from '../books/catalogBookRepository.js';
import {listRecentReadingProgress} from '../library/readingProgressRepository.js';
import type {BookDetailPayload, HomeCatalogPayload} from '../types.js';
import {
  getCurrentlyReadingBook,
  getRecentlyReadingBooks,
  toProgressAwareBookRecord,
} from './catalogReadingBooks.js';
import {listShelfCards} from './shelfCatalogService.js';

export function getHomeCatalog(): HomeCatalogPayload {
  const recentProgress = listRecentReadingProgress(20);

  return {
    currentlyReading: getCurrentlyReadingBook(recentProgress),
    recentlyReading: getRecentlyReadingBooks(recentProgress, 5),
    recentlyAdded: listRecentCatalogBooks(8),
    shelves: listShelfCards(),
  };
}

export function getCurrentReadingBook() {
  return getCurrentlyReadingBook(listRecentReadingProgress(20));
}

export function getBookDetail(bookId: string): BookDetailPayload | null {
  const book = getCatalogBookById(bookId);

  if (!book) {
    return null;
  }

  const recentProgress = listRecentReadingProgress(20);
  const progress = recentProgress.find((item) => item.bookId === book.id) ?? null;

  return {book: toProgressAwareBookRecord(book, progress)};
}
