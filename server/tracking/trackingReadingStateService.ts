import {getBookContentRevision} from '../books/bookFileRepository.js';
import {database} from '../database.js';
import {clearBookCompleted} from '../library/completedBookRepository.js';
import {updateReadingProgressContentRevision} from '../library/readingProgressRepository.js';

const reconcileTrackedBookReadingStateTransaction = database.transaction((bookId: string) => {
  const progressRevisionChanged = updateReadingProgressContentRevision(
    bookId,
    getBookContentRevision(bookId),
  );
  const completionChanged = clearBookCompleted(bookId);

  return progressRevisionChanged || completionChanged;
});

export function reconcileTrackedBookReadingState(bookId: string) {
  return reconcileTrackedBookReadingStateTransaction(bookId);
}
