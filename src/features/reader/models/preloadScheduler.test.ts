import assert from 'node:assert/strict';
import test from 'node:test';

import {
  buildReaderPreloadIndexSequence,
  buildRetainedReaderChapterIndexSet,
  sortReaderIndexesForEviction,
} from './preloadScheduler';

test('builds preload indexes in a 2 to 1 ahead-behind order', () => {
  assert.deepEqual(
    buildReaderPreloadIndexSequence(10, 4, 5, 3),
    [5, 3, 6, 7, 2, 8, 9, 1],
  );
});

test('supports unbounded preload windows', () => {
  assert.deepEqual(
    buildReaderPreloadIndexSequence(6, 2, -1, -1),
    [3, 1, 4, 5, 0],
  );
});

test('builds retained chapter indexes for the active window', () => {
  assert.deepEqual(
    [...buildRetainedReaderChapterIndexSet(8, 3, 2, 1)].sort((left, right) => left - right),
    [2, 3, 4, 5],
  );
});

test('evicts farthest chapters before nearer ones', () => {
  assert.deepEqual(
    sortReaderIndexesForEviction([1, 2, 5, 7], 4),
    [7, 1, 2, 5],
  );
});
