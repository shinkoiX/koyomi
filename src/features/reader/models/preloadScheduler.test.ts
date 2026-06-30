import assert from 'node:assert/strict';
import test from 'node:test';

import {
  buildPreloadIndexSequence,
  buildRetainedIndexSet,
  sortIndexesForEviction,
} from './preloadScheduler';

test('builds preload indexes in a 2 to 1 ahead-behind order', () => {
  assert.deepEqual(
    buildPreloadIndexSequence(10, 4, 5, 3),
    [5, 3, 6, 7, 2, 8, 9, 1],
  );
});

test('supports unbounded preload windows', () => {
  assert.deepEqual(
    buildPreloadIndexSequence(6, 2, -1, -1),
    [3, 1, 4, 5, 0],
  );
});

test('builds page preload indexes at volume edges', () => {
  assert.deepEqual(
    buildPreloadIndexSequence(5, 0, 3, 2),
    [1, 2, 3],
  );
  assert.deepEqual(
    buildPreloadIndexSequence(5, 4, 3, 2),
    [3, 2],
  );
});

test('builds retained chapter indexes for the active window', () => {
  assert.deepEqual(
    [...buildRetainedIndexSet(8, 3, 2, 1)].sort((left, right) => left - right),
    [2, 3, 4, 5],
  );
});

test('evicts farthest chapters before nearer ones', () => {
  assert.deepEqual(
    sortIndexesForEviction([1, 2, 5, 7], 4),
    [7, 1, 2, 5],
  );
});
