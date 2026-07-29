import assert from 'node:assert/strict';
import test from 'node:test';

import type {MangaReaderPage} from '@/features/library/models/types';
import {readerCacheSettingsDefaults} from '@/features/reader/config/cacheSettings';
import {
  buildMangaAdjacentPageImageLoadRequests,
  buildMangaPageImageLoadRequests,
  dedupeMangaPageImageLoadRequests,
} from './mangaPageImageLoadRequests';

test('maps page indexes to unique image load requests', () => {
  assert.deepEqual(buildMangaPageImageLoadRequests(createPages('current', 3), [1, 1, 2, 99]), [
    {imageUrl: 'current-1', pageIndex: 1},
    {imageUrl: 'current-2', pageIndex: 2},
  ]);
});

test('plans bounded next-volume image requests at the end of a volume', () => {
  assert.deepEqual(buildMangaAdjacentPageImageLoadRequests({
    currentPageCount: 3,
    currentPageIndex: 2,
    nextVolumePages: createPages('next', 10),
    previousVolumePages: createPages('previous', 10),
    readerCacheSettings: readerCacheSettingsDefaults,
  }), Array.from({length: 6}, (_value, index) => ({
    imageUrl: `next-${index}`,
    pageIndex: index + 3,
  })));
});

test('deduplicates current and adjacent image requests by resource url', () => {
  assert.deepEqual(dedupeMangaPageImageLoadRequests([
    {imageUrl: 'shared', pageIndex: 1},
    {imageUrl: 'shared', pageIndex: 5},
    {imageUrl: 'unique', pageIndex: 6},
  ]), [
    {imageUrl: 'shared', pageIndex: 1},
    {imageUrl: 'unique', pageIndex: 6},
  ]);
});

function createPages(prefix: string, pageCount: number): MangaReaderPage[] {
  return Array.from({length: pageCount}, (_value, index) => ({
    height: 1_600,
    imageUrl: `${prefix}-${index}`,
    index,
    sourcePageIndexes: [index],
    width: 1_100,
  }));
}
