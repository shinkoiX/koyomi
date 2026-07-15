import {database} from '../database.js';
import {createLogger} from '../logger.js';

const insertCompletedBookStatement = database.prepare(`
  INSERT INTO completed_books (book_id, completed_at)
  VALUES (?, ?)
  ON CONFLICT(book_id) DO NOTHING
`);
const deleteCompletedBookStatement = database.prepare(`
  DELETE FROM completed_books
  WHERE book_id = ?
`);
const selectCompletedBookStatement = database.prepare(`
  SELECT 1
  FROM completed_books
  WHERE book_id = ?
`);
const completedBookLogger = createLogger({component: 'completedBookRepository'});

export function markBookCompleted(bookId: string) {
  const result = insertCompletedBookStatement.run(bookId, new Date().toISOString());

  if (result.changes > 0) {
    completedBookLogger.info({bookId}, 'Marked book as completed');
  }

  return result.changes > 0;
}

export function clearBookCompleted(bookId: string) {
  const result = deleteCompletedBookStatement.run(bookId);

  if (result.changes > 0) {
    completedBookLogger.info({bookId}, 'Cleared completed book status');
  }

  return result.changes > 0;
}

export function isBookCompleted(bookId: string) {
  return Boolean(selectCompletedBookStatement.get(bookId));
}
