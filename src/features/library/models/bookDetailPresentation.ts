import type {ReadingBook, SelectableBook} from './types';
import {messages} from '@/i18n';

export function getReadingProgressLabel(book: SelectableBook) {
  return isReadingBook(book) && book.progress > 0
    ? `${book.progress}%`
    : messages.book.notStarted;
}

export function getLastReadLabel(book: SelectableBook) {
  return isReadingBook(book) && book.lastRead
    ? book.lastRead
    : messages.book.neverRead;
}

export function hasReadingProgress(book: SelectableBook) {
  return isReadingBook(book) && book.progress > 0;
}

function isReadingBook(book: SelectableBook): book is ReadingBook {
  return 'progress' in book && 'lastRead' in book;
}
