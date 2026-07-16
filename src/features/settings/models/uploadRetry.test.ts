import assert from 'node:assert/strict';
import test from 'node:test';

import {ApiError} from '@/services/http/apiClient';

import {runUploadWithRetries} from './uploadRetry';

test('retries transient upload failures and returns the successful result', async () => {
  const attempts: number[] = [];
  const retries: number[] = [];
  const waits: number[] = [];

  const result = await runUploadWithRetries({
    createInactiveError: () => new Error('inactive'),
    isActive: () => true,
    maxAttempts: 3,
    onAttemptStart: (attempt) => attempts.push(attempt),
    onRetryScheduled: (attempt) => retries.push(attempt),
    runAttempt: async (attempt) => {
      if (attempt === 1) {
        throw new Error('network');
      }

      return 'uploaded';
    },
    waitForRetry: async (attempt) => {
      waits.push(attempt);
    },
  });

  assert.equal(result, 'uploaded');
  assert.deepEqual(attempts, [1, 2]);
  assert.deepEqual(retries, [2]);
  assert.deepEqual(waits, [1]);
});

test('does not retry client-side API failures', async () => {
  let attemptCount = 0;

  await assert.rejects(
    runUploadWithRetries({
      createInactiveError: () => new Error('inactive'),
      isActive: () => true,
      maxAttempts: 3,
      onAttemptStart: () => undefined,
      onRetryScheduled: () => undefined,
      runAttempt: async () => {
        attemptCount += 1;
        throw new ApiError('invalid upload', 400);
      },
      waitForRetry: async () => undefined,
    }),
    {message: 'invalid upload'},
  );

  assert.equal(attemptCount, 1);
});

test('stops retrying when the upload run becomes inactive', async () => {
  let isActive = true;
  let attemptCount = 0;

  await assert.rejects(
    runUploadWithRetries({
      createInactiveError: () => new Error('inactive'),
      isActive: () => isActive,
      maxAttempts: 3,
      onAttemptStart: () => undefined,
      onRetryScheduled: () => undefined,
      runAttempt: async () => {
        attemptCount += 1;
        throw new Error('network');
      },
      waitForRetry: async () => {
        isActive = false;
      },
    }),
    {message: 'network'},
  );

  assert.equal(attemptCount, 1);
});
