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
  const series = listSeriesBooks(bookId);
  const index = series.findIndex((book) => book.id === bookId);
  if (index < 0 || index === series.length - 1) return null;

  const next = series[index + 1];
  const book = getCatalogBookById(next.id)!;
  const contentRevision = getBookContentRevision(next.id);
  const progress = getReadingProgressForRevision(next.id, contentRevision);
  const isCompleted = book.isCompleted || progress?.bookProgress === 1;
  const chapter = progress && !isCompleted ? getResumeChapterTitle(progress, book.bookType === 'Manga') : undefined;
  return {
    id: next.id,
    title: next.title,
    volume: next.volume,
    contentRevision,
    sourceRevision: getBookContentRevision(bookId),
    isCompleted,
    resumeChapterTitle: chapter && chapter !== next.title && chapter !== next.volume?.title ? chapter : undefined,
    progress,
  };
}
