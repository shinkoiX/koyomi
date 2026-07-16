import assert from 'node:assert/strict';
import test from 'node:test';

import {compareCatalogLabels, paginateCatalogItems} from './catalogPagination.js';

test('normalizes catalog pagination boundaries without changing the payload contract', () => {
  assert.deepEqual(paginateCatalogItems(['a', 'b', 'c'], -2, 2.9), {
    hasMore: true,
    items: ['a', 'b'],
    limit: 2,
    offset: 0,
    totalCount: 3,
  });
  assert.deepEqual(paginateCatalogItems(['a', 'b', 'c'], 2, 200), {
    hasMore: false,
    items: ['c'],
    limit: 100,
    offset: 2,
    totalCount: 3,
  });
});

test('sorts catalog labels naturally and case-insensitively', () => {
  assert.ok(compareCatalogLabels('Volume 2', 'Volume 10') < 0);
  assert.equal(compareCatalogLabels('alpha', 'ALPHA'), 0);
});
