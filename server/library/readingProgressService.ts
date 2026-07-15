import {getBookContentRevision} from '../books/bookFileRepository.js';
import {database} from '../database.js';
import type {UpdateReadingProgressInput} from '../types.js';
import {markBookCompleted} from './completedBookRepository.js';
import {upsertReadingProgress} from './readingProgressRepository.js';

const saveReadingProgressTransaction = database.transaction((input: UpdateReadingProgressInput) => {
  const progress = upsertReadingProgress(input);
  const completionChanged = progress.bookProgress === 1
    && input.contentRevision === getBookContentRevision(input.bookId)
    && markBookCompleted(input.bookId);

  return {completionChanged, progress};
});

export function saveReadingProgress(input: UpdateReadingProgressInput) {
  return saveReadingProgressTransaction(input);
}
