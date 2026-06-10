import assert from 'node:assert/strict';
import test from 'node:test';

import {
  assertAuthLoginAllowed,
  AuthLoginRateLimitError,
  clearAuthLoginRateLimits,
  clearFailedAuthLogins,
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
