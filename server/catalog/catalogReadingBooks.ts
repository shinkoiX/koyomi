import fs from 'node:fs';

import {getBookFileById} from '../books/bookFileRepository.js';
import {
  formatRelativeTime,
  getCatalogBookById,
  toCatalogLibraryBookRecord,
} from '../books/catalogBookRepository.js';
import {getCoverThumbnailAssetPaths} from '../epub/coverAssetProcessor.js';
import {getBookSeriesKey} from '../metadata/navigationRepository.js';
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
  const seenSeries = new Set<string>();

  for (const progress of progressRecords) {
    const book = getCatalogBookById(progress.bookId);

    if (!book) {
      continue;
    }

    const seriesKey = getBookSeriesKey(book.id);
    if (seriesKey) {
      const seriesIdentity = `${book.shelfId}\0${seriesKey}`;
      if (seenSeries.has(seriesIdentity)) {
        continue;
      }
      seenSeries.add(seriesIdentity);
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
  const volumeCover = resolveCurrentMangaVolumeCover(book, progress);

  return {
    ...toCatalogLibraryBookRecord(book),
    ...(volumeCover ?? {}),
    chapter: progress.chapterTitle || progress.chapterId,
    lastRead: formatRelativeTime(progress.updatedAt),
    lastReadChapterId: progress.chapterId,
    lastReadParagraphIndex: progress.paragraphIndex,
    lastReadParagraphOffsetPx: progress.paragraphOffsetPx,
    progress: roundedProgress,
  };
}

function resolveCurrentMangaVolumeCover(
  book: CatalogBookRecord,
  progress: ReadingProgressRecord,
) {
  if (book.bookType !== 'Manga') {
    return null;
  }

  const volumeFile = getBookFileById(progress.chapterId);

  if (!volumeFile || volumeFile.bookId !== book.id || volumeFile.isMissing) {
    return null;
  }

  const thumbnail = getCoverThumbnailAssetPaths({
    contentFingerprint: volumeFile.contentFingerprint,
  });

  if (thumbnail.publicPath === book.coverThumbnail || !fs.existsSync(thumbnail.filePath)) {
    return null;
  }

  return {
    cover: thumbnail.publicPath,
    coverThumbnail: thumbnail.publicPath,
  };
}
