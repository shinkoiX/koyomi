import assert from 'node:assert/strict';
import test from 'node:test';

import {createIdlePrefetchScheduler} from './idlePrefetchScheduler';

test('runs one prefetch task per idle opportunity in sequence', async () => {
  const fakeEnvironment = createFakeEnvironment();
  const firstTask = createDeferred<void>();
  const executions: string[] = [];
  const scheduler = createIdlePrefetchScheduler({
    environment: fakeEnvironment.environment,
  });

  scheduler.start([
    {
      id: 'first',
      run: async () => {
        executions.push('first');
        await firstTask.promise;
      },
    },
    {
      id: 'second',
      run: async () => {
        executions.push('second');
      },
    },
  ]);

  assert.equal(fakeEnvironment.idleCallbackCount(), 1);
  fakeEnvironment.runNextIdleCallback();
  assert.deepEqual(executions, ['first']);
  assert.equal(fakeEnvironment.idleCallbackCount(), 0);

  firstTask.resolve();
  await flushPromises();

  assert.equal(fakeEnvironment.idleCallbackCount(), 1);
  fakeEnvironment.runNextIdleCallback();
  await flushPromises();

  assert.deepEqual(executions, ['first', 'second']);
});

test('defers queued prefetch work until the activity quiet period ends', () => {
  const fakeEnvironment = createFakeEnvironment();
  const scheduler = createIdlePrefetchScheduler({
    environment: fakeEnvironment.environment,
    quietPeriodMs: 1000,
  });

  scheduler.start([{id: 'task', run: async () => undefined}]);
  assert.equal(fakeEnvironment.idleCallbackCount(), 1);

  scheduler.notifyActivity();

  assert.equal(fakeEnvironment.idleCallbackCount(), 0);
  assert.deepEqual(fakeEnvironment.timerDelays(), [1000]);

  fakeEnvironment.runNextTimer();

  assert.equal(fakeEnvironment.idleCallbackCount(), 1);
});

test('waits while hidden and cancels scheduled work permanently', () => {
  const fakeEnvironment = createFakeEnvironment();
  fakeEnvironment.setVisible(false);
  const scheduler = createIdlePrefetchScheduler({
    environment: fakeEnvironment.environment,
  });

  scheduler.start([{id: 'task', run: async () => undefined}]);
  assert.equal(fakeEnvironment.idleCallbackCount(), 0);

  fakeEnvironment.setVisible(true);
  scheduler.notifyVisibilityChange();
  assert.equal(fakeEnvironment.idleCallbackCount(), 1);

  scheduler.cancel();
  assert.equal(fakeEnvironment.idleCallbackCount(), 0);

  scheduler.notifyVisibilityChange();
  assert.equal(fakeEnvironment.idleCallbackCount(), 0);
});

test('reports completion only after every queued task finishes', async () => {
  const fakeEnvironment = createFakeEnvironment();
  let completionCount = 0;
  const scheduler = createIdlePrefetchScheduler({
    environment: fakeEnvironment.environment,
    onComplete: () => {
      completionCount += 1;
    },
  });

  scheduler.start([
    {id: 'first', run: async () => undefined},
    {id: 'second', run: async () => undefined},
  ]);
  fakeEnvironment.runNextIdleCallback();
  await flushPromises();
  assert.equal(completionCount, 0);

  fakeEnvironment.runNextIdleCallback();
  await flushPromises();
  assert.equal(completionCount, 1);

  scheduler.cancel();
  assert.equal(completionCount, 1);
});

function createFakeEnvironment() {
  let currentTime = 0;
  let isVisible = true;
  let nextHandle = 1;
  const idleCallbacks = new Map<number, () => void>();
  const timers = new Map<number, {callback: () => void; delayMs: number}>();

  return {
    environment: {
      cancelIdle: (handle: number) => {
        idleCallbacks.delete(handle);
      },
      clearTimer: (handle: number) => {
        timers.delete(handle);
      },
      isVisible: () => isVisible,
      now: () => currentTime,
      requestIdle: (callback: () => void) => {
        const handle = nextHandle;
        nextHandle += 1;
        idleCallbacks.set(handle, callback);
        return handle;
      },
      setTimer: (callback: () => void, delayMs: number) => {
        const handle = nextHandle;
        nextHandle += 1;
        timers.set(handle, {callback, delayMs});
        return handle;
      },
    },
    idleCallbackCount: () => idleCallbacks.size,
    runNextIdleCallback() {
      const entry = idleCallbacks.entries().next().value as [number, () => void] | undefined;

      if (entry) {
        idleCallbacks.delete(entry[0]);
        entry[1]();
      }
    },
    runNextTimer() {
      const entry = timers.entries().next().value as
        | [number, {callback: () => void; delayMs: number}]
        | undefined;

      if (entry) {
        timers.delete(entry[0]);
        currentTime += entry[1].delayMs;
        entry[1].callback();
      }
    },
    setVisible(value: boolean) {
      isVisible = value;
    },
    timerDelays: () => [...timers.values()].map(({delayMs}) => delayMs),
  };
}

function createDeferred<T>() {
  let resolve!: (value: T | PromiseLike<T>) => void;
  const promise = new Promise<T>((resolvePromise) => {
    resolve = resolvePromise;
  });

  return {promise, resolve};
}

async function flushPromises() {
  await Promise.resolve();
  await Promise.resolve();
}
