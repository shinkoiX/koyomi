import assert from 'node:assert/strict';
import test from 'node:test';

import {createRouteDataCacheStore} from './routeDataCache';

test('serves stale route data while distinguishing it from fresh data', () => {
  let now = 0;
  const cache = createTestCache(() => now);

  cache.write('home', {version: 1});
  assert.deepEqual(cache.read<{version: number}>('home'), {
    data: {version: 1},
    status: 'fresh',
    updatedAt: 0,
  });

  now = 11;
  assert.equal(cache.read<{version: number}>('home')?.status, 'stale');

  now = 101;
  assert.equal(cache.read('home'), null);
});

test('evicts the least recently used route entry above the capacity limit', () => {
  const cache = createRouteDataCacheStore({
    freshTtlMs: 10,
    maxEntries: 2,
    staleTtlMs: 100,
  });

  cache.write('home', 1);
  cache.write('library', 2);
  assert.equal(cache.read('home')?.data, 1);
  cache.write('favorites', 3);

  assert.equal(cache.read('library'), null);
  assert.equal(cache.read('home')?.data, 1);
  assert.equal(cache.read('favorites')?.data, 3);
  assert.equal(cache.getMetrics().evictions, 1);
});

test('deduplicates concurrent route refreshes and publishes the result', async () => {
  const cache = createTestCache(Date.now);
  const request = createDeferredRequest<string>();
  let loadCount = 0;
  const load = () => {
    loadCount += 1;
    return request.promise;
  };

  const firstRequest = cache.refresh('book:1', load);
  const secondRequest = cache.refresh('book:1', load);

  assert.equal(firstRequest, secondRequest);
  assert.equal(loadCount, 1);
  assert.equal(cache.getMetrics().requestDeduplications, 1);

  request.resolve('Book');
  assert.equal(await firstRequest, 'Book');
  assert.equal(cache.read('book:1')?.data, 'Book');
});

test('revalidates stale prefetches without removing the visible value', async () => {
  let now = 0;
  const cache = createTestCache(() => now);

  cache.write('settings', 'old');
  now = 20;
  const request = createDeferredRequest<string>();
  const prefetch = cache.prefetch('settings', () => request.promise);

  assert.equal(cache.read('settings')?.data, 'old');

  request.resolve('new');
  assert.equal(await prefetch, 'new');
  assert.equal(cache.read('settings')?.data, 'new');
});

test('returns stale data immediately while refreshing it in the background', async () => {
  let now = 0;
  const cache = createTestCache(() => now);
  const request = createDeferredRequest<string>();

  cache.write('reader-settings', 'old');
  now = 20;

  assert.equal(
    await cache.loadStaleWhileRevalidate('reader-settings', () => request.promise),
    'old',
  );
  assert.equal(cache.getMetrics().pendingRequestCount, 1);

  request.resolve('new');
  await request.promise;
  await Promise.resolve();
  assert.equal(cache.read('reader-settings')?.data, 'new');
});

test('invalidates a route data namespace without clearing unrelated entries', () => {
  const cache = createTestCache(Date.now);

  cache.write('collection:shelf-1:first', 1);
  cache.write('collection:shelf-2:second', 2);
  cache.write('book:1', 3);
  cache.invalidatePrefix('collection:');

  assert.equal(cache.read('collection:shelf-1:first'), null);
  assert.equal(cache.read('collection:shelf-2:second'), null);
  assert.equal(cache.read('book:1')?.data, 3);
});

function createTestCache(now: () => number) {
  return createRouteDataCacheStore({
    freshTtlMs: 10,
    maxEntries: 3,
    now,
    staleTtlMs: 100,
  });
}

function createDeferredRequest<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((resolvePromise) => {
    resolve = resolvePromise;
  });

  return {promise, resolve};
}
