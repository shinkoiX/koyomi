import {
  formatRelativeTime,
  getCatalogBookById,
  toCatalogLibraryBookRecord,
} from '../books/catalogBookRepository.js';
import type {
  CatalogBookRecord,
  CatalogLibraryBookRecord,
  ReadingBookRecord,
  ReadingProgressRecord,
} from '../types.js';

export function getCurrentlyReadingBook(progressRecords: ReadingProgressRecord[]): ReadingBookRecord | null {
  return getRecentlyReadingBooks(progressRecords, 1)[0] ?? null;
}

export function getRecentlyReadingBooks(progressRecords: ReadingProgressRecord[], limit: number): ReadingBookRecord[] {
  const readingBooks: ReadingBookRecord[] = [];

  for (const progress of progressRecords) {
    const book = getCatalogBookById(progress.bookId);

    if (!book) {
      continue;
    }

    readingBooks.push(toReadingBookRecord(book, progress));

    if (readingBooks.length >= limit) {
      break;
    }
  }

  return readingBooks;
}

export function toProgressAwareBookRecord(
  book: CatalogBookRecord,
  progress: ReadingProgressRecord | null,
): CatalogLibraryBookRecord {
  return progress ? toReadingBookRecord(book, progress) : toCatalogLibraryBookRecord(book);
}

function toReadingBookRecord(book: CatalogBookRecord, progress: ReadingProgressRecord): ReadingBookRecord {
  const roundedProgress = Math.min(Math.max(Math.round(progress.bookProgress * 100), 1), 100);

  return {
    ...toCatalogLibraryBookRecord(book),
    chapter: progress.chapterTitle || progress.chapterId,
    lastRead: formatRelativeTime(progress.updatedAt),
    lastReadChapterId: progress.chapterId,
    lastReadParagraphIndex: progress.paragraphIndex,
    lastReadParagraphOffsetPx: progress.paragraphOffsetPx,
    progress: roundedProgress,
  };
}
