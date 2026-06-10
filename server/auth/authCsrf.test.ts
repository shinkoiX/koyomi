import assert from 'node:assert/strict';
import test from 'node:test';

import {createAuthCsrfToken, isMatchingAuthCsrfToken} from './authCsrf.js';
import {AuthSecretNotConfiguredError} from './authSecrets.js';

test('creates and verifies auth CSRF tokens from the session token', () => {
  const env = {KOYOMI_SECRET_KEY: 'csrf-test-secret'};
  const csrfToken = createAuthCsrfToken('session-token', env);

  assert.match(csrfToken, /^[A-Za-z0-9_-]+$/);
  assert.equal(isMatchingAuthCsrfToken('session-token', csrfToken, env), true);
  assert.equal(isMatchingAuthCsrfToken('other-session-token', csrfToken, env), false);
  assert.equal(isMatchingAuthCsrfToken('session-token', 'invalid-token', env), false);
});

test('requires auth secret for CSRF tokens', () => {
  assert.throws(
    () => createAuthCsrfToken('session-token', {}),
    AuthSecretNotConfiguredError,
  );
});
