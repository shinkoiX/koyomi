import assert from 'node:assert/strict';
import test from 'node:test';

import {
  clearRouteDataCache,
  createRouteDataCacheRollback,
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

test('deduplicates concurrent route data requests', async () => {
  const request = createDeferred<string>();
  let loadCount = 0;
  const load = () => {
    loadCount += 1;
    return request.promise;
  };

  const first = loadRouteData('catalog', load);
  const second = loadRouteData('catalog', load);

  assert.equal(loadCount, 1);
  assert.equal(first, second);

  request.resolve('loaded');

  assert.equal(await first, 'loaded');
  assert.equal(readRouteDataCache<string>('catalog'), 'loaded');
});

test('prevents a superseded request from overwriting a forced refresh', async () => {
  const firstRequest = createDeferred<string>();
  const forcedRequest = createDeferred<string>();

  const first = loadRouteData('catalog', () => firstRequest.promise);
  const forced = loadRouteData('catalog', () => forcedRequest.promise, {force: true});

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
  const rollback = createRouteDataCacheRollback((key) => key.startsWith('shelf:'));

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

test('prefix invalidation cancels matching pending requests without touching others', async () => {
  const staleRequest = createDeferred<string>();
  const retainedRequest = createDeferred<string>();
  const stale = loadRouteData('covers:shelf:a:0', () => staleRequest.promise);
  const retained = loadRouteData('covers:shelf:b:0', () => retainedRequest.promise);

  deleteRouteDataCacheByPrefix('covers:shelf:a:');
  staleRequest.resolve('stale');
  retainedRequest.resolve('retained');

  assert.equal(await stale, 'stale');
  assert.equal(await retained, 'retained');
  assert.equal(readRouteDataCache('covers:shelf:a:0'), null);
  assert.equal(readRouteDataCache('covers:shelf:b:0'), 'retained');
});

test('does not restore a rollback snapshot after a newer cache invalidation', () => {
  writeRouteDataCache('book:one', {completed: false});
  const rollback = createRouteDataCacheRollback((key) => key === 'book:one');
  updateRouteDataCache<{completed: boolean}>(
    'book:one',
    (current) => ({...current, completed: true}),
  );
  rollback.seal();

  deleteRouteDataCacheWhere((key) => key === 'book:one');

  assert.equal(rollback.rollback(), false);
  assert.equal(readRouteDataCache('book:one'), null);
});

function createDeferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });

  return {promise, reject, resolve};
}
