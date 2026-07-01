import assert from 'node:assert/strict';
import test from 'node:test';

import type {MangaReaderPage} from '@/features/library/models/types';
import {
  buildMangaPageImageLoadIndexes,
  buildMangaPageImageRetainedIndexSet,
  sumMangaPageImageCacheBytes,
  trimMangaPageImageCache,
  type MangaPageImageCacheEntry,
} from './mangaPageImageCache';

test('builds manga page image load indexes with active pages first', () => {
  assert.deepEqual(
    buildMangaPageImageLoadIndexes({
      activePageIndexes: [5],
      aheadLimit: 3,
      behindLimit: 1,
      currentPageIndex: 3,
      pageCount: 8,
    }),
    [3, 5, 4, 2, 6],
  );
});

test('retains active manga page images outside the preload window', () => {
  assert.deepEqual(
    [...buildMangaPageImageRetainedIndexSet({
      activePageIndexes: [7],
      aheadLimit: 1,
      behindLimit: 1,
      currentPageIndex: 3,
      pageCount: 8,
    })].sort((left, right) => left - right),
    [2, 3, 4, 7],
  );
});

test('releases manga page images outside the retained window', () => {
  const cache = createCache(5, 10);
  const releasedImageUrls: string[] = [];

  const removedImageUrls = trimMangaPageImageCache({
    activePageIndexes: [],
    aheadLimit: 1,
    behindLimit: 1,
    cache,
    currentPageIndex: 2,
    maxImageBytes: null,
    pages: createPages(5),
    releaseEntry: (entry) => {
      releasedImageUrls.push(entry.imageUrl);
    },
  });

  assert.deepEqual(removedImageUrls, ['page-0', 'page-4']);
  assert.deepEqual(releasedImageUrls, ['page-0', 'page-4']);
  assert.deepEqual([...cache.keys()], ['page-1', 'page-2', 'page-3']);
});

test('protects current and active manga page images during budget trimming', () => {
  const cache = createCache(5, 10);
  const releasedImageUrls: string[] = [];

  const removedImageUrls = trimMangaPageImageCache({
    activePageIndexes: [4],
    aheadLimit: -1,
    behindLimit: -1,
    cache,
    currentPageIndex: 2,
    maxImageBytes: 10,
    pages: createPages(5),
    releaseEntry: (entry) => {
      releasedImageUrls.push(entry.imageUrl);
    },
  });

  assert.deepEqual(removedImageUrls, ['page-0', 'page-3', 'page-1']);
  assert.deepEqual(releasedImageUrls, removedImageUrls);
  assert.deepEqual([...cache.keys()], ['page-2', 'page-4']);
  assert.equal(sumMangaPageImageCacheBytes(cache), 20);
});

function createPages(pageCount: number): MangaReaderPage[] {
  return Array.from({length: pageCount}, (_, index) => ({
    imageUrl: `page-${index}`,
    index,
    sourcePageIndexes: [index],
  }));
}

function createCache(pageCount: number, estimatedBytes: number) {
  return new Map<string, MangaPageImageCacheEntry>(
    createPages(pageCount).map((page) => [page.imageUrl, {
      abortController: null,
      estimatedBytes,
      imageUrl: page.imageUrl,
      loadedBytes: estimatedBytes,
      objectUrl: `blob:${page.imageUrl}`,
      pageIndex: page.index,
      speedBytesPerSecond: null,
      status: 'loaded',
      totalBytes: estimatedBytes,
    }]),
  );
}
