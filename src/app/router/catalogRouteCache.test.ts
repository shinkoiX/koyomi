import assert from 'node:assert/strict';
import test from 'node:test';

import type {PaginatedCatalogPayload} from '@/features/library/models/types';
import {
  clearRouteDataCache,
  readRouteDataCache,
} from '@/services/library/routeDataCache';

import {
  loadPaginatedRouteCache,
  type PaginatedRouteCache,
} from './catalogRouteCache';

test.afterEach(() => {
  clearRouteDataCache();
});

test('deduplicates and stores paginated route prefetches in route-ready shape', async () => {
  const request = createDeferred<PaginatedCatalogPayload<string>>();
  let loadCount = 0;
  const loadPage = () => {
    loadCount += 1;
    return request.promise;
  };

  const first = loadPaginatedRouteCache('library', loadPage);
  const second = loadPaginatedRouteCache('library', loadPage);

  assert.equal(loadCount, 1);
  assert.equal(first, second);

  request.resolve({
    hasMore: false,
    items: ['book'],
    limit: 30,
    offset: 0,
    totalCount: 1,
  });

  const result = await first;

  assert.deepEqual(result.items, ['book']);
  assert.deepEqual(
    readRouteDataCache<PaginatedRouteCache<string>>('library'),
    result,
  );

  await loadPaginatedRouteCache('library', loadPage);
  assert.equal(loadCount, 1);
});

function createDeferred<T>() {
  let resolve!: (value: T | PromiseLike<T>) => void;
  const promise = new Promise<T>((resolvePromise) => {
    resolve = resolvePromise;
  });

  return {promise, resolve};
}
