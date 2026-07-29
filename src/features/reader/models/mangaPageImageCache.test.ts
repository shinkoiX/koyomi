import assert from 'node:assert/strict';
import test from 'node:test';

import type {MangaReaderPage} from '@/features/library/models/types';
import {
  buildMangaAdjacentPageImageLoadIndexes,
  buildMangaPageImageLoadIndexes,
  buildMangaPageImageRetainedIndexSet,
  releaseFailedMangaReaderPageImages,
  releaseMangaReaderPageImageEntry,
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

test('builds adjacent manga page image load indexes from overflow windows', () => {
  assert.deepEqual(
    buildMangaAdjacentPageImageLoadIndexes({
      aheadLimit: 5,
      behindLimit: 2,
      currentPageCount: 10,
      currentPageIndex: 8,
      maxAheadCount: 6,
      maxBehindCount: 2,
      nextPageCount: 4,
      previousPageCount: 5,
    }),
    {
      nextPageIndexes: [0, 1, 2, 3],
      previousPageIndexes: [],
    },
  );

  assert.deepEqual(
    buildMangaAdjacentPageImageLoadIndexes({
      aheadLimit: 2,
      behindLimit: 3,
      currentPageCount: 10,
      currentPageIndex: 0,
      maxAheadCount: 6,
      maxBehindCount: 3,
      nextPageCount: 4,
      previousPageCount: 5,
    }),
    {
      nextPageIndexes: [],
      previousPageIndexes: [4, 3, 2],
    },
  );
});

test('caps unbounded adjacent manga page image load windows', () => {
  assert.deepEqual(
    buildMangaAdjacentPageImageLoadIndexes({
      aheadLimit: -1,
      behindLimit: -1,
      currentPageCount: 4,
      currentPageIndex: 3,
      maxAheadCount: 2,
      maxBehindCount: 1,
      nextPageCount: 5,
      previousPageCount: 5,
    }),
    {
      nextPageIndexes: [0, 1],
      previousPageIndexes: [],
    },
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

test('retains extra manga page image urls outside the current volume window', () => {
  const cache = createCache(5, 10);
  cache.set('next-page-0', {
    abortController: null,
    estimatedBytes: 10,
    imageUrl: 'next-page-0',
    loadedBytes: 10,
    objectUrl: 'blob:next-page-0',
    pageIndex: 5,
    speedBytesPerSecond: null,
    status: 'loaded',
    totalBytes: 10,
  });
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
    retainedImageUrls: new Set(['next-page-0']),
  });

  assert.deepEqual(removedImageUrls, ['page-0', 'page-4']);
  assert.deepEqual(releasedImageUrls, ['page-0', 'page-4']);
  assert.deepEqual([...cache.keys()], ['page-1', 'page-2', 'page-3', 'next-page-0']);
});

test('aborts pending image work and revokes the object url when releasing an entry', () => {
  const abortController = new AbortController();
  const entry: MangaPageImageCacheEntry = {
    abortController,
    estimatedBytes: 10,
    imageUrl: 'page-1',
    loadedBytes: 10,
    objectUrl: 'blob:page-1',
    pageIndex: 1,
    speedBytesPerSecond: null,
    status: 'loaded',
    totalBytes: 10,
  };
  const revokedObjectUrls: string[] = [];
  const originalRevokeObjectUrl = URL.revokeObjectURL;

  URL.revokeObjectURL = (objectUrl) => {
    revokedObjectUrls.push(objectUrl);
  };

  try {
    releaseMangaReaderPageImageEntry(entry);
  } finally {
    URL.revokeObjectURL = originalRevokeObjectUrl;
  }

  assert.equal(abortController.signal.aborted, true);
  assert.deepEqual(revokedObjectUrls, ['blob:page-1']);
});

test('releases every failed manga page while preserving loaded and loading entries', () => {
  const cache = createCache(3, 10);
  const releasedImageUrls: string[] = [];

  cache.set('page-0', {...cache.get('page-0')!, objectUrl: null, status: 'error'});
  cache.set('page-1', {...cache.get('page-1')!, objectUrl: null, status: 'loading'});
  cache.set('page-2', {...cache.get('page-2')!, objectUrl: null, status: 'error'});

  const removedImageUrls = releaseFailedMangaReaderPageImages(cache, (entry) => {
    releasedImageUrls.push(entry.imageUrl);
  });

  assert.deepEqual(removedImageUrls, ['page-0', 'page-2']);
  assert.deepEqual(releasedImageUrls, removedImageUrls);
  assert.deepEqual([...cache.keys()], ['page-1']);
});

function createPages(pageCount: number): MangaReaderPage[] {
  return Array.from({length: pageCount}, (_, index) => ({
    height: 1_600,
    imageUrl: `page-${index}`,
    index,
    sourcePageIndexes: [index],
    width: 1_100,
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
