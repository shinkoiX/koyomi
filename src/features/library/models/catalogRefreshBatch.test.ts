import assert from 'node:assert/strict';
import test from 'node:test';

import {createCatalogRefreshBatch} from './catalogRefreshBatch';

test('deduplicates shelf changes within one refresh batch', () => {
  const batch = createCatalogRefreshBatch();
  batch.add({shelfId: 'shelf-a'});
  batch.add({shelfId: 'shelf-b'});
  batch.add({shelfId: 'shelf-a'});

  assert.deepEqual(batch.flush(), {
    requiresFullRefresh: false,
    shelfIds: ['shelf-a', 'shelf-b'],
  });
  assert.deepEqual(batch.flush(), {
    requiresFullRefresh: false,
    shelfIds: [],
  });
});

test('promotes malformed events to a full refresh for the batch', () => {
  const batch = createCatalogRefreshBatch();
  batch.add({shelfId: 'shelf-a'});
  batch.add(null);

  assert.deepEqual(batch.flush(), {
    requiresFullRefresh: true,
    shelfIds: ['shelf-a'],
  });
});
