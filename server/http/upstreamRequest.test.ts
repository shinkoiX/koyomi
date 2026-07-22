import assert from 'node:assert/strict';
import test from 'node:test';

import {fetchWithTransientRetry, fetchWithTimeout} from './upstreamRequest.js';

test('retries transient upstream responses and stops after success', async () => {
  const originalFetch = globalThis.fetch;
  let requestCount = 0;
  globalThis.fetch = async () => {
    requestCount += 1;
    return new Response('', {status: requestCount === 1 ? 503 : 200});
  };

  try {
    const response = await fetchWithTransientRetry('https://example.test', {}, {retryBackoffMs: [0]});
    assert.equal(response.status, 200);
    assert.equal(requestCount, 2);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('aborts upstream requests after the configured timeout', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (_input, init) => await new Promise<Response>((_resolve, reject) => {
    const guardTimeout = setTimeout(() => {
      reject(new Error('Expected the upstream request to be aborted.'));
    }, 1_000);

    init?.signal?.addEventListener('abort', () => {
      clearTimeout(guardTimeout);
      reject(init.signal?.reason);
    }, {once: true});
  });

  try {
    await assert.rejects(
      () => fetchWithTimeout('https://example.test', {}, 5),
      (error: unknown) => error instanceof DOMException && error.name === 'TimeoutError',
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});
