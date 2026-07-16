import assert from 'node:assert/strict';
import test from 'node:test';

import type {ShelfCollectionDetail} from '@/features/library/models/types';

import {createLibraryCollectionCache} from './libraryCollectionCache';

test('clears collection details for only the selected shelf', () => {
  const cache = createLibraryCollectionCache();
  const firstDetail = createCollectionDetail('first');
  const secondDetail = createCollectionDetail('second');
  cache.set('shelf-a', firstDetail.id, firstDetail);
  cache.set('shelf-b', secondDetail.id, secondDetail);

  cache.clearShelf('shelf-a');

  assert.equal(cache.get('shelf-a', firstDetail.id), null);
  assert.equal(cache.get('shelf-b', secondDetail.id), secondDetail);
});

function createCollectionDetail(id: string): ShelfCollectionDetail {
  return {
    bookCount: 0,
    books: [],
    cover: '',
    covers: [],
    id,
    name: id,
    sourceType: 'upload',
  };
}
