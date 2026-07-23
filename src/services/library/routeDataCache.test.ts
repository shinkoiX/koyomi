import assert from 'node:assert/strict';
import test from 'node:test';

import {
  clearRouteDataCache,
  createRouteDataCacheRollback,
  createRouteDataCacheStore,
  deleteRouteDataCacheByPrefix,
  deleteRouteDataCacheWhere,
  findRouteDataCache,
  loadRouteData,
  readRouteDataCache,
  updateRouteDataCache,
  writeRouteDataCache,
} from './routeDataCache';

test.afterEach(() => {
  clearRouteDataCache();
});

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
  const request = createDeferred<string>();
  let loadCount = 0;
  const load = () => {
    loadCount += 1;
    return request.promise;
  };

  const firstRequest = cache.refresh('book:1', load);
  const secondRequest = cache.refresh('book:1', load);

  await Promise.resolve();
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
  const request = createDeferred<string>();
  const prefetch = cache.prefetch('settings', () => request.promise);

  assert.equal(cache.read('settings')?.data, 'old');

  request.resolve('new');
  assert.equal(await prefetch, 'new');
  assert.equal(cache.read('settings')?.data, 'new');
});

test('returns stale data immediately while refreshing it in the background', async () => {
  let now = 0;
  const cache = createTestCache(() => now);
  const request = createDeferred<string>();

  cache.write('reader-settings', 'old');
  now = 20;

  assert.equal(
    await cache.loadStaleWhileRevalidate(
      'reader-settings',
      () => request.promise,
    ),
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

test('prevents a superseded request from overwriting a forced refresh', async () => {
  const firstRequest = createDeferred<string>();
  const forcedRequest = createDeferred<string>();

  const first = loadRouteData('catalog', () => firstRequest.promise);
  await Promise.resolve();
  const forced = loadRouteData(
    'catalog',
    () => forcedRequest.promise,
    {force: true},
  );

  firstRequest.resolve('stale');
  assert.equal(await first, 'stale');
  assert.equal(readRouteDataCache<string>('catalog'), null);

  forcedRequest.resolve('fresh');
  assert.equal(await forced, 'fresh');
  assert.equal(readRouteDataCache<string>('catalog'), 'fresh');
});

test('returns cached falsy route data without reloading', async () => {
  writeRouteDataCache('count', 0);
  let loadCount = 0;

  const result = await loadRouteData('count', async () => {
    loadCount += 1;
    return 1;
  });

  assert.equal(result, 0);
  assert.equal(loadCount, 0);
});

test('updates, searches, and rolls back selected cache entries', () => {
  writeRouteDataCache('shelf:a', {count: 1});
  writeRouteDataCache('shelf:b', {count: 2});
  const rollback = createRouteDataCacheRollback(
    (key) => key.startsWith('shelf:'),
  );

  assert.equal(
    updateRouteDataCache<{count: number}>('shelf:a', (current) => ({
      count: current.count + 1,
    })),
    true,
  );
  deleteRouteDataCacheWhere((key) => key === 'shelf:b');
  rollback.seal();

  assert.equal(
    findRouteDataCache<number>((key, data) =>
      key === 'shelf:a' ? (data as {count: number}).count : null),
    2,
  );

  assert.equal(rollback.rollback(), true);
  assert.deepEqual(readRouteDataCache('shelf:a'), {count: 1});
  assert.deepEqual(readRouteDataCache('shelf:b'), {count: 2});
});

test('prefix invalidation suppresses matching pending writes', async () => {
  const staleRequest = createDeferred<string>();
  const retainedRequest = createDeferred<string>();
  const stale = loadRouteData(
    'collage:shelf:a:0',
    () => staleRequest.promise,
  );
  const retained = loadRouteData(
    'collage:shelf:b:0',
    () => retainedRequest.promise,
  );

  await Promise.resolve();
  deleteRouteDataCacheByPrefix('collage:shelf:a:');
  staleRequest.resolve('stale');
  retainedRequest.resolve('retained');

  assert.equal(await stale, 'stale');
  assert.equal(await retained, 'retained');
  assert.equal(readRouteDataCache('collage:shelf:a:0'), null);
  assert.equal(readRouteDataCache('collage:shelf:b:0'), 'retained');
});

test('does not restore a rollback after newer cache invalidation', () => {
  writeRouteDataCache('book:one', {completed: false});
  const rollback = createRouteDataCacheRollback(
    (key) => key === 'book:one',
  );
  updateRouteDataCache<{completed: boolean}>(
    'book:one',
    (current) => ({...current, completed: true}),
  );
  rollback.seal();

  deleteRouteDataCacheWhere((key) => key === 'book:one');

  assert.equal(rollback.rollback(), false);
  assert.equal(readRouteDataCache('book:one'), null);
});

function createTestCache(now: () => number) {
  return createRouteDataCacheStore({
    freshTtlMs: 10,
    maxEntries: 3,
    now,
    staleTtlMs: 100,
  });
}

function createDeferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });

  return {promise, reject, resolve};
}
