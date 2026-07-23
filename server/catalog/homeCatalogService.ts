import {getCatalogBookById, listRecentCatalogBooks} from '../books/catalogBookRepository.js';
import {listCurrentReadingProgress} from '../library/readingProgressQueryService.js';
import type {BookDetailPayload, HomeCatalogPayload} from '../types.js';
import {
  getCurrentlyReadingBook,
  getRecentlyReadingBooks,
  toProgressAwareBookRecord,
} from './catalogReadingBooks.js';
import {listShelfCards} from './shelfCatalogService.js';

export function getHomeCatalog(): HomeCatalogPayload {
  const recentProgress = listCurrentReadingProgress(20);

  return {
    currentlyReading: getCurrentlyReadingBook(recentProgress),
    recentlyReading: getRecentlyReadingBooks(recentProgress, 5),
    recentlyAdded: listRecentCatalogBooks(8),
    shelves: listShelfCards('portrait'),
  };
}

export function getCurrentReadingBook() {
  return getCurrentlyReadingBook(listCurrentReadingProgress(20));
}

export function getBookDetail(bookId: string): BookDetailPayload | null {
  const book = getCatalogBookById(bookId);

  if (!book) {
    return null;
  }

  const recentProgress = listCurrentReadingProgress(20);
  const progress = recentProgress.find((item) => item.bookId === book.id) ?? null;

  return {book: toProgressAwareBookRecord(book, progress)};
}
