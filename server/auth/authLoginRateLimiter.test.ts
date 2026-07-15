import assert from 'node:assert/strict';
import test from 'node:test';

import {
  assertAuthLoginAllowed,
  AuthLoginRateLimitError,
  clearAuthLoginRateLimits,
  clearFailedAuthLogins,
  getAuthLoginRateLimitRecordCount,
  globalAuthLoginRateLimitKey,
  recordFailedAuthLogin,
} from './authLoginRateLimiter.js';

test('limits repeated failed auth login attempts', () => {
  clearAuthLoginRateLimits();

  for (let attempt = 0; attempt < 5; attempt += 1) {
    assert.doesNotThrow(() => assertAuthLoginAllowed('127.0.0.1'));
    recordFailedAuthLogin('127.0.0.1');
  }

  assert.throws(
    () => assertAuthLoginAllowed('127.0.0.1'),
    AuthLoginRateLimitError,
  );
});

test('applies login limits across every supplied identity', () => {
  clearAuthLoginRateLimits();

  for (let attempt = 0; attempt < 5; attempt += 1) {
    recordFailedAuthLogin(['ip:one', 'account:one']);
  }

  assert.throws(() => assertAuthLoginAllowed(['ip:two', 'account:one']), AuthLoginRateLimitError);
});

test('bounds the number of tracked login identities', () => {
  const previousValue = process.env.KOYOMI_AUTH_RATE_LIMIT_MAX_KEYS;
  process.env.KOYOMI_AUTH_RATE_LIMIT_MAX_KEYS = '3';
  clearAuthLoginRateLimits();

  try {
    recordFailedAuthLogin(['one', 'two', 'three', 'four']);
    assert.equal(getAuthLoginRateLimitRecordCount(), 3);
  } finally {
    clearAuthLoginRateLimits();

    if (previousValue === undefined) {
      delete process.env.KOYOMI_AUTH_RATE_LIMIT_MAX_KEYS;
    } else {
      process.env.KOYOMI_AUTH_RATE_LIMIT_MAX_KEYS = previousValue;
    }
  }
});

test('keeps the global limiter when the identity map is full', () => {
  const previousValue = process.env.KOYOMI_AUTH_RATE_LIMIT_MAX_KEYS;
  process.env.KOYOMI_AUTH_RATE_LIMIT_MAX_KEYS = '1';
  clearAuthLoginRateLimits();

  try {
    for (let attempt = 0; attempt < 100; attempt += 1) {
      recordFailedAuthLogin([globalAuthLoginRateLimitKey, `identity:${attempt}`]);
    }

    assert.throws(
      () => assertAuthLoginAllowed(globalAuthLoginRateLimitKey),
      AuthLoginRateLimitError,
    );
  } finally {
    clearAuthLoginRateLimits();

    if (previousValue === undefined) {
      delete process.env.KOYOMI_AUTH_RATE_LIMIT_MAX_KEYS;
    } else {
      process.env.KOYOMI_AUTH_RATE_LIMIT_MAX_KEYS = previousValue;
    }
  }
});

test('clears auth login limit after successful login or window expiry', () => {
  clearAuthLoginRateLimits();

  for (let attempt = 0; attempt < 5; attempt += 1) {
    recordFailedAuthLogin('127.0.0.1', 0);
  }

  assert.throws(
    () => assertAuthLoginAllowed('127.0.0.1', 1),
    AuthLoginRateLimitError,
  );

  clearFailedAuthLogins('127.0.0.1');
  assert.doesNotThrow(() => assertAuthLoginAllowed('127.0.0.1', 1));

  for (let attempt = 0; attempt < 5; attempt += 1) {
    recordFailedAuthLogin('127.0.0.1', 0);
  }

  assert.doesNotThrow(() => assertAuthLoginAllowed('127.0.0.1', 15 * 60 * 1000));
});
