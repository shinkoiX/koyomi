import assert from 'node:assert/strict';
import test from 'node:test';

import {
  getLastReadLabel,
  getReadingProgressLabel,
  hasReadingProgress,
} from './bookDetailPresentation';

test('formats absent and active reading progress consistently', () => {
  const baseBook = {
    author: 'Author',
    bookType: 'NovelPublished' as const,
    cover: '',
    id: 'book',
    isCompleted: false,
    isFavorite: false,
    shelfId: 'shelf',
    title: 'Book',
  };

  assert.equal(getReadingProgressLabel(baseBook), 'Not started');
  assert.equal(getLastReadLabel(baseBook), 'Never read');
  assert.equal(hasReadingProgress(baseBook), false);

  const readingBook = {
    ...baseBook,
    chapter: 'Chapter',
    lastRead: 'Today',
    lastReadChapterId: 'chapter',
    lastReadParagraphIndex: 0,
    lastReadParagraphOffsetPx: 0,
    progress: 25,
  };

  assert.equal(getReadingProgressLabel(readingBook), '25%');
  assert.equal(getLastReadLabel(readingBook), 'Today');
  assert.equal(hasReadingProgress(readingBook), true);
});
