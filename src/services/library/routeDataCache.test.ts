import assert from 'node:assert/strict';
import test from 'node:test';

import {
  clearRouteDataCache,
  loadRouteData,
  readRouteDataCache,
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

function createDeferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });

  return {promise, reject, resolve};
}
