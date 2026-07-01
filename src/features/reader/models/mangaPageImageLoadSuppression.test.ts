import assert from 'node:assert/strict';
import test from 'node:test';

import {
  shouldStartMangaPageImageLoad,
  syncSuppressedMangaPageImageUrls,
} from './mangaPageImageLoadSuppression';

test('suppresses budget-evicted preload images until they become active', () => {
  const suppressedImageUrls = new Set<string>();

  syncSuppressedMangaPageImageUrls({
    activeImageUrls: new Set(['page-0']),
    loadRequestImageUrls: new Set(['page-0', 'page-1', 'page-2']),
    removedImageUrls: ['page-1'],
    suppressedImageUrls,
  });

  assert.equal(shouldStartMangaPageImageLoad({
    activeImageUrls: new Set(['page-0']),
    imageUrl: 'page-1',
    suppressedImageUrls,
  }), false);
  assert.deepEqual([...suppressedImageUrls], ['page-1']);

  assert.equal(shouldStartMangaPageImageLoad({
    activeImageUrls: new Set(['page-1']),
    imageUrl: 'page-1',
    suppressedImageUrls,
  }), true);
  assert.deepEqual([...suppressedImageUrls], []);
});

test('does not suppress images removed outside the current load request window', () => {
  const suppressedImageUrls = new Set(['page-4']);

  syncSuppressedMangaPageImageUrls({
    activeImageUrls: new Set(['page-0']),
    loadRequestImageUrls: new Set(['page-0', 'page-1']),
    removedImageUrls: ['page-4'],
    suppressedImageUrls,
  });

  assert.deepEqual([...suppressedImageUrls], []);
});
