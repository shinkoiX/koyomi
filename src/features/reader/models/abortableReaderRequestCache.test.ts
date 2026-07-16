import assert from 'node:assert/strict';
import test from 'node:test';

import {
  createAbortableReaderRequestCache,
  isReaderRequestAbortError,
} from './abortableReaderRequestCache';

test('deduplicates concurrent reader requests and removes them after completion', async () => {
  const cache = createAbortableReaderRequestCache<string>();
  const request = createDeferredRequest<string>();
  let loadCount = 0;
  const load = () => {
    loadCount += 1;
    return request.promise;
  };

  const firstRequest = cache.getOrCreate('volume-1', load);
  const secondRequest = cache.getOrCreate('volume-1', load);

  assert.equal(firstRequest, secondRequest);
  assert.equal(loadCount, 1);
  assert.equal(cache.getPendingRequestCount(), 1);

  request.resolve('payload');

  assert.equal(await firstRequest, 'payload');
  await Promise.resolve();
  assert.equal(cache.getPendingRequestCount(), 0);
});

test('aborts stale reader requests while retaining the active target', async () => {
  const cache = createAbortableReaderRequestCache<string>();
  const signals = new Map<string, AbortSignal>();
  const requests = new Map<string, ReturnType<typeof createDeferredRequest<string>>>();

  for (const key of ['previous', 'active', 'next']) {
    const request = createDeferredRequest<string>();
    requests.set(key, request);
    void cache.getOrCreate(key, (signal) => {
      signals.set(key, signal);
      signal.addEventListener('abort', () => request.reject(createAbortError()), {once: true});
      return request.promise;
    }).catch(() => undefined);
  }

  cache.abortExcept(new Set(['active']));

  assert.equal(signals.get('previous')?.aborted, true);
  assert.equal(signals.get('active')?.aborted, false);
  assert.equal(signals.get('next')?.aborted, true);
  assert.equal(cache.getPendingRequestCount(), 1);

  requests.get('active')?.resolve('active payload');
  await Promise.resolve();
  await Promise.resolve();
  assert.equal(cache.getPendingRequestCount(), 0);
});

test('starts a fresh request after an aborted request with the same key', async () => {
  const cache = createAbortableReaderRequestCache<string>();
  const firstRequest = createDeferredRequest<string>();
  const firstPromise = cache.getOrCreate('chapter-1', (signal) => {
    signal.addEventListener('abort', () => firstRequest.reject(createAbortError()), {once: true});
    return firstRequest.promise;
  });

  cache.abort('chapter-1');
  await assert.rejects(firstPromise, {name: 'AbortError'});

  const secondPromise = cache.getOrCreate('chapter-1', async () => 'fresh payload');
  assert.equal(await secondPromise, 'fresh payload');
});

test('identifies aborted reader requests without hiding other failures', () => {
  assert.equal(isReaderRequestAbortError(createAbortError()), true);
  assert.equal(isReaderRequestAbortError(new Error('Network failed.')), false);
});

function createDeferredRequest<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });

  return {promise, reject, resolve};
}

function createAbortError() {
  return new DOMException('The reader request was aborted.', 'AbortError');
}
