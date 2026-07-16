import assert from 'node:assert/strict';
import test from 'node:test';

import {createIncrementalVisibleItemsStateCache} from './incrementalVisibleItemsState';

test('retains the expanded visible item count for a revisited catalog', () => {
  const cache = createIncrementalVisibleItemsStateCache();

  cache.write('library', 90);
  cache.write('favorites', 60);

  assert.equal(cache.read('library'), 90);
  assert.equal(cache.read('favorites'), 60);
});

test('bounds retained visible item state by least recent use', () => {
  const cache = createIncrementalVisibleItemsStateCache(2);

  cache.write('library', 90);
  cache.write('favorites', 60);
  assert.equal(cache.read('library'), 90);
  cache.write('shelf:1', 120);

  assert.equal(cache.read('favorites'), null);
  assert.equal(cache.getEntryCount(), 2);
});
