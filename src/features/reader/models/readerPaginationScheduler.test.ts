import assert from 'node:assert/strict';
import test from 'node:test';

import {
  getReaderPaginationFrameBudgetMs,
  scheduleReaderPaginationTask,
  type ReaderPaginationSchedulerHost,
} from './readerPaginationScheduler';

test('keeps every reader pagination priority within a single-frame work budget', () => {
  assert.ok(getReaderPaginationFrameBudgetMs('preload') <= 4);
  assert.ok(getReaderPaginationFrameBudgetMs('normal') <= 8);
  assert.ok(getReaderPaginationFrameBudgetMs('restore') <= 12);
});

test('schedules active pagination on animation frames and supports cancellation', () => {
  let animationCallback: ((timestamp: number) => void) | null = null;
  let cancelledHandle: number | null = null;
  const host: ReaderPaginationSchedulerHost = {
    cancelAnimationFrame(handle) {
      cancelledHandle = handle;
    },
    requestAnimationFrame(callback) {
      animationCallback = callback;
      return 17;
    },
  };
  let receivedBudget = 0;
  const scheduledTask = scheduleReaderPaginationTask('normal', (budgetMs) => {
    receivedBudget = budgetMs;
  }, host);

  assert.ok(animationCallback);
  animationCallback(0);
  assert.equal(receivedBudget, getReaderPaginationFrameBudgetMs('normal'));

  scheduledTask.cancel();
  assert.equal(cancelledHandle, 17);
});

test('uses browser idle time for adjacent chapter preloads', () => {
  let idleCallback: ((deadline: {timeRemaining: () => number}) => void) | null = null;
  let requestedTimeout = 0;
  const host: ReaderPaginationSchedulerHost = {
    cancelAnimationFrame() {},
    cancelIdleCallback() {},
    requestAnimationFrame() {
      throw new Error('Preload pagination should prefer idle time.');
    },
    requestIdleCallback(callback, options) {
      idleCallback = callback;
      requestedTimeout = options.timeout;
      return 21;
    },
  };
  let receivedBudget = 0;

  scheduleReaderPaginationTask('preload', (budgetMs) => {
    receivedBudget = budgetMs;
  }, host);

  assert.ok(idleCallback);
  idleCallback({timeRemaining: () => 2.5});
  assert.equal(receivedBudget, 2.5);
  assert.ok(requestedTimeout > 0);
});
