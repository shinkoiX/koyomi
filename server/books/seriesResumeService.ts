import {getCatalogBookById} from './catalogBookRepository.js';
import {getCurrentReadingProgress} from '../library/readingProgressQueryService.js';
import {listSeriesBooks} from '../metadata/navigationRepository.js';
import type {ReadingProgressRecord} from '../types.js';

export interface SeriesResumeTarget {
  changed: boolean;
  progress: ReadingProgressRecord | null;
  requestedBookId: string;
  targetBookId: string;
}

export function resolveSeriesResumeTarget(bookId: string): SeriesResumeTarget | null {
  const requestedBook = getCatalogBookById(bookId);

  if (!requestedBook) {
    return null;
  }

  const seriesBooks = listSeriesBooks(bookId);
  const candidateIds = seriesBooks.length > 1
    ? seriesBooks.map((book) => book.id)
    : [bookId];

  let bestBookId: string | null = null;
  let bestProgress: ReadingProgressRecord | null = null;
  let bestSeriesIndex = -1;

  for (const [seriesIndex, candidateId] of candidateIds.entries()) {
    const progress = getCurrentReadingProgress(candidateId);

    if (!progress) {
      continue;
    }

    if (
      !bestProgress ||
      progress.updatedAt > bestProgress.updatedAt ||
      (progress.updatedAt === bestProgress.updatedAt && seriesIndex > bestSeriesIndex)
    ) {
      bestBookId = candidateId;
      bestProgress = progress;
      bestSeriesIndex = seriesIndex;
    }
  }

  const targetBookId = bestBookId ?? bookId;

  return {
    changed: targetBookId !== bookId,
    progress: bestProgress,
    requestedBookId: bookId,
    targetBookId,
  };
}
