import assert from 'node:assert/strict';
import test from 'node:test';

import {createImageWarmScheduler} from './imageWarmScheduler';

test('limits image warming concurrency and promotes critical requests', async () => {
  const startedUrls: string[] = [];
  const resolvers = new Map<string, () => void>();
  const scheduler = createImageWarmScheduler((url) => new Promise<void>((resolve) => {
    startedUrls.push(url);
    resolvers.set(url, resolve);
  }), 2);

  scheduler.schedule('background-1');
  scheduler.schedule('background-2');
  scheduler.schedule('background-3');
  scheduler.schedule('critical', 'critical');

  assert.deepEqual(startedUrls, ['background-1', 'background-2']);

  resolvers.get('background-1')?.();
  await Promise.resolve();
  await Promise.resolve();

  assert.deepEqual(startedUrls, ['background-1', 'background-2', 'critical']);

  resolvers.get('background-2')?.();
  resolvers.get('critical')?.();
  await Promise.resolve();
  await Promise.resolve();

  assert.deepEqual(startedUrls, ['background-1', 'background-2', 'critical', 'background-3']);
  resolvers.get('background-3')?.();
});

test('deduplicates queued image warm requests', async () => {
  let loadCount = 0;
  let resolveLoad: (() => void) | null = null;
  const scheduler = createImageWarmScheduler(() => new Promise<void>((resolve) => {
    loadCount += 1;
    resolveLoad = resolve;
  }), 1);

  scheduler.schedule('cover');
  scheduler.schedule('cover', 'critical');

  assert.equal(loadCount, 1);
  resolveLoad?.();
  await Promise.resolve();
});

test('bounds the pending queue and lets critical work replace background work', async () => {
  const startedUrls: string[] = [];
  const resolvers = new Map<string, () => void>();
  const scheduler = createImageWarmScheduler(
    (url) => new Promise<void>((resolve) => {
      startedUrls.push(url);
      resolvers.set(url, resolve);
    }),
    1,
    2,
  );

  scheduler.schedule('active');
  scheduler.schedule('background-1');
  scheduler.schedule('background-2');
  scheduler.schedule('background-dropped');
  scheduler.schedule('critical', 'critical');

  resolvers.get('active')?.();
  await Promise.resolve();
  await Promise.resolve();

  assert.deepEqual(startedUrls, ['active', 'critical']);

  resolvers.get('critical')?.();
  await Promise.resolve();
  await Promise.resolve();

  assert.deepEqual(startedUrls, ['active', 'critical', 'background-1']);

  resolvers.get('background-1')?.();
  await Promise.resolve();
  await Promise.resolve();

  assert.deepEqual(startedUrls, ['active', 'critical', 'background-1']);
});
