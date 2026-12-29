import {getBookContentRevision} from '../books/bookFileRepository.js';
import type {ReadingProgressRecord} from '../types.js';
import {getReadingProgress, listRecentReadingProgress} from './readingProgressRepository.js';

export function getCurrentReadingProgress(bookId: string) {
  return getReadingProgressForRevision(bookId, getBookContentRevision(bookId));
}

export function getReadingProgressForRevision(bookId: string, contentRevision: string) {
  const progress = getReadingProgress(bookId);

  return progress?.contentRevision === contentRevision ? progress : null;
}

export function listCurrentReadingProgress(limit?: number): ReadingProgressRecord[] {
  return listRecentReadingProgress(limit).filter(
    (progress) => progress.contentRevision === getBookContentRevision(progress.bookId),
  );
}
