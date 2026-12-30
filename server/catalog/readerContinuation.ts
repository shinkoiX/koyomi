import type {NextSeriesBook} from '../../shared/library/bookNavigation.js';
import {getActiveBookFileByBookId, getBookContentRevision, getBookFileById} from '../books/bookFileRepository.js';
import {getCatalogBookById} from '../books/catalogBookRepository.js';
import {getReadingProgressForRevision} from '../library/readingProgressQueryService.js';
import {getFileNavigation, listSeriesBooks} from '../metadata/navigationRepository.js';

function getResumeChapterTitle(progress: NonNullable<NextSeriesBook['progress']>, manga: boolean) {
  // Manga positions identify a volume and source page. Text positions identify a chapter and paragraph.
  const file = manga ? getBookFileById(progress.chapterId) : getActiveBookFileByBookId(progress.bookId);
  if (!file || file.bookId !== progress.bookId) return undefined;
  const entries = getFileNavigation(file).navigation;
  const current = entries?.filter((entry) =>
    entry.chapterId === progress.chapterId && entry.index <= progress.paragraphIndex).at(-1);
  return current?.title ?? (manga ? undefined : progress.chapterTitle);
}

export function getNextSeriesBook(bookId: string): NextSeriesBook | null {
  return getAdjacentSeriesBook(bookId, 1);
}

export function getPreviousSeriesBook(bookId: string): NextSeriesBook | null {
  return getAdjacentSeriesBook(bookId, -1);
}

function getAdjacentSeriesBook(bookId: string, offset: -1 | 1): NextSeriesBook | null {
  const series = listSeriesBooks(bookId);
  const index = series.findIndex((book) => book.id === bookId);
  const targetIndex = index + offset;
  if (index < 0 || targetIndex < 0 || targetIndex >= series.length) return null;

  const target = series[targetIndex];
  const book = getCatalogBookById(target.id)!;
  const contentRevision = getBookContentRevision(target.id);
  const progress = getReadingProgressForRevision(target.id, contentRevision);
  const isCompleted = book.isCompleted || progress?.bookProgress === 1;
  const chapter = progress ? getResumeChapterTitle(progress, book.bookType === 'Manga') : undefined;
  return {
    id: target.id,
    title: target.title,
    volume: target.volume,
    contentRevision,
    sourceRevision: getBookContentRevision(bookId),
    isCompleted,
    resumeChapterTitle: chapter && chapter !== target.title && chapter !== target.volume?.title ? chapter : undefined,
    progress,
  };
}
