import {getBookContentRevision} from '../books/bookFileRepository.js';
import {getCatalogBookById} from '../books/catalogBookRepository.js';
import {database} from '../database.js';
import {markMangaVolumeCompletedFromProgress} from '../manga/mangaVolumeCompletionService.js';
import type {UpdateReadingProgressInput} from '../types.js';
import {markBookCompleted} from './completedBookRepository.js';
import {getReadingProgressForRevision} from './readingProgressQueryService.js';
import {upsertReadingProgress} from './readingProgressRepository.js';

const saveReadingProgressTransaction = database.transaction((input: UpdateReadingProgressInput) => {
  const currentContentRevision = getBookContentRevision(input.bookId);

  if (input.contentRevision !== currentContentRevision) {
    throw new ReadingProgressRevisionConflictError();
  }

  if (
    input.expectedUpdatedAt !== undefined &&
    input.expectedUpdatedAt !== (getReadingProgressForRevision(input.bookId, currentContentRevision)?.updatedAt ?? null)
  ) {
    throw new ReadingProgressWriteConflictError();
  }

  const progress = upsertReadingProgress(input);
  const book = getCatalogBookById(input.bookId);
  let completionChanged = false;
  let volumeCompletionChanged = false;

  if (book?.bookType === 'Manga' && progress.chapterProgress === 1) {
    const change = markMangaVolumeCompletedFromProgress(input.bookId, progress.chapterId);

    completionChanged = change?.bookCompletionChanged ?? false;
    volumeCompletionChanged = change?.volumeCompletionChanged ?? false;
  } else if (book?.bookType !== 'Manga' && progress.bookProgress === 1) {
    completionChanged = markBookCompleted(input.bookId);
  }

  return {completionChanged, progress, volumeCompletionChanged};
});

export function saveReadingProgress(input: UpdateReadingProgressInput) {
  return saveReadingProgressTransaction(input);
}

export class ReadingProgressRevisionConflictError extends Error {
  constructor() {
    super('The book content changed before this reading position was saved.');
    this.name = 'ReadingProgressRevisionConflictError';
  }
}

export class ReadingProgressWriteConflictError extends Error {
  constructor() {
    super('The reading position was updated by another reader.');
    this.name = 'ReadingProgressWriteConflictError';
  }
}
