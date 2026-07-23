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
      hasCoverRotation: false,
      id: 'shelf',
      name: 'Shelf',
    }],
  });

  assert.deepEqual(urls, [
    '/shelf-cover',
    '/current',
    '/reading',
    '/recent',
  ]);
});

test('keeps home warmup bounded without dropping reading covers', () => {
  const urls = selectHomeWarmImageUrls({
    currentlyReading: createReadingBook('current'),
    recentlyAdded: Array.from({length: 12}, (_, index) => createRecentBook(`recent-${index}`)),
    recentlyReading: Array.from({length: 12}, (_, index) => createReadingBook(`reading-${index}`)),
    shelves: Array.from({length: 10}, (_, shelfIndex) => ({
      bookType: 'Manga' as const,
      count: 8,
      cover: `/shelf-${shelfIndex}`,
      covers: Array.from(
        {length: 8},
        (_, coverIndex) => `/shelf-${shelfIndex}-${coverIndex}`,
      ),
      hasCoverRotation: true,
      id: `shelf-${shelfIndex}`,
      name: `Shelf ${shelfIndex}`,
    })),
  });

  assert.equal(urls.length, 19);
  assert.ok(urls.includes('/current'));
  assert.ok(urls.includes('/reading-0'));
  assert.ok(urls.includes('/recent-0'));
});

function createReadingBook(id: string) {
  return {
    author: 'Author',
    bookType: 'NovelPublished' as const,
    chapter: 'Chapter',
    cover: `/${id}`,
    id,
    isCompleted: false,
    isFavorite: false,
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
