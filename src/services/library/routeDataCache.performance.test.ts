import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import test from 'node:test';

import {createRouteDataCacheStore} from './routeDataCache';

test('serves fifty thousand warmed route transitions within the performance budget', () => {
  const cache = createRouteDataCacheStore({
    freshTtlMs: 60_000,
    maxEntries: 120,
    staleTtlMs: 120_000,
  });

  for (let index = 0; index < 120; index += 1) {
    cache.write(`route:${index}`, {index});
  }

  const startedAt = performance.now();

  for (let transitionIndex = 0; transitionIndex < 50_000; transitionIndex += 1) {
    const routeIndex = transitionIndex % 120;
    assert.equal(cache.read<{index: number}>(`route:${routeIndex}`)?.data.index, routeIndex);
  }

  const durationMs = performance.now() - startedAt;

  assert.ok(durationMs < 1_000, `Expected warmed route reads below 1000 ms, received ${durationMs.toFixed(2)} ms.`);
  assert.deepEqual(cache.getMetrics(), {
    entryCount: 120,
    evictions: 0,
    freshHits: 50_000,
    misses: 0,
    pendingRequestCount: 0,
    requestDeduplications: 0,
    requestStarts: 0,
    staleHits: 0,
    writes: 120,
  });
});

test('avoids route loaders across ten thousand warmed asynchronous transitions', async () => {
  const cache = createRouteDataCacheStore({
    freshTtlMs: 60_000,
    maxEntries: 20,
    staleTtlMs: 120_000,
  });
  let loadCount = 0;

  for (let index = 0; index < 20; index += 1) {
    cache.write(`route:${index}`, index);
  }

  const startedAt = performance.now();
  const results = await Promise.all(
    Array.from({length: 10_000}, (_value, transitionIndex) => {
      const routeIndex = transitionIndex % 20;

      return cache.load(`route:${routeIndex}`, async () => {
        loadCount += 1;
        return routeIndex;
      });
    }),
  );
  const durationMs = performance.now() - startedAt;

  assert.equal(loadCount, 0);
  assert.equal(results.length, 10_000);
  assert.ok(
    durationMs < 1_000,
    `Expected asynchronous warmed transitions below 1000 ms, received ${durationMs.toFixed(2)} ms.`,
  );
});
