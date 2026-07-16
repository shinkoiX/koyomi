import assert from 'node:assert/strict';
import test from 'node:test';

import {selectHomeWarmImageUrls} from './useHomeImageWarmup';

test('selects bounded and ordered home image warmup urls', () => {
  const urls = selectHomeWarmImageUrls({
    currentlyReading: createReadingBook('current'),
    recentlyAdded: [createRecentBook('recent')],
    recentlyReading: [createReadingBook('reading')],
    shelves: [{
      bookType: 'Manga',
      count: 2,
      cover: '/shelf-cover',
      covers: ['/shelf-1', '/shelf-2'],
      id: 'shelf',
      name: 'Shelf',
    }],
  });

  assert.deepEqual(urls, [
    '/shelf-1',
    '/shelf-2',
    '/current',
    '/reading',
    '/recent',
  ]);
});

function createReadingBook(id: string) {
  return {
    author: 'Author',
    bookType: 'NovelPublished' as const,
    chapter: 'Chapter',
    cover: `/${id}`,
    id,
    isCompleted: false,
    lastRead: 'Today',
    lastReadChapterId: 'chapter',
    lastReadParagraphIndex: 0,
    lastReadParagraphOffsetPx: 0,
    progress: 10,
    shelfId: 'shelf',
    title: id,
  };
}

function createRecentBook(id: string) {
  return {
    added: 'Today',
    author: 'Author',
    bookType: 'NovelPublished' as const,
    cover: `/${id}`,
    id,
    shelfId: 'shelf',
    title: id,
  };
}
