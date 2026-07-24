import assert from 'node:assert/strict';
import test from 'node:test';

import {
  AuthNotConfiguredError,
  createAuthSession,
  createOidcAuthSession,
  InvalidAuthCredentialsError,
  toAuthSessionRecord,
} from './authService.js';
import {createAuthPasswordHash} from './authPasswordHash.js';
import {parseAuthLoginInput} from '../http/authRequestParsers.js';

test('parses auth login input', () => {
  assert.deepEqual(parseAuthLoginInput({password: 'secret', username: ' admin '}), {
    success: true,
    data: {
      password: 'secret',
      username: 'admin',
    },
  });
});

test('rejects invalid auth login input', () => {
  assert.equal(parseAuthLoginInput(null).success, false);
  assert.equal(parseAuthLoginInput({password: 'secret'}).success, false);
  assert.equal(parseAuthLoginInput({password: '', username: 'admin'}).success, false);
  assert.equal(parseAuthLoginInput({password: 'secret', username: ''}).success, false);
  assert.equal(parseAuthLoginInput({password: 1, username: 'admin'}).success, false);
  assert.equal(parseAuthLoginInput({password: 'secret', username: 1}).success, false);
});

test('creates auth session for configured credentials', () => {
  const passwordHash = createAuthPasswordHash('secret');
  const session = createAuthSession(
    {password: 'secret', username: 'admin'},
    {
      KOYOMI_AUTH_PASSWORD_HASH: passwordHash,
      KOYOMI_AUTH_SESSION_TTL_HOURS: '2',
      KOYOMI_AUTH_USERNAME: 'admin',
      KOYOMI_SECRET_KEY: 'test-secret-key',
    },
  );

  assert.equal(session.displayName, 'admin');
  assert.equal(session.username, 'admin');
  assert.equal(session.issuedAt, session.signedInAt);
  assert.match(session.signedInAt, /^\d{4}-\d{2}-\d{2}T/);
  assert.match(session.expiresAt, /^\d{4}-\d{2}-\d{2}T/);
  assert.ok(Date.parse(session.expiresAt) > Date.parse(session.issuedAt));
  assert.match(session.token, /^[A-Za-z0-9_-]+$/);
  assert.match(session.csrfToken, /^[A-Za-z0-9_-]+$/);

  const publicSession = toAuthSessionRecord(session, session.token, {
    KOYOMI_SECRET_KEY: 'test-secret-key',
  });

  assert.equal(publicSession.csrfToken, session.csrfToken);
  assert.equal('token' in publicSession, false);
});

test('creates auth session for local plaintext credentials', () => {
  const session = createAuthSession(
    {password: 'secret', username: 'admin'},
    {
      KOYOMI_AUTH_PASSWORD: 'secret',
      KOYOMI_AUTH_USERNAME: 'admin',
      KOYOMI_SECRET_KEY: 'test-secret-key',
    },
  );

  assert.equal(session.username, 'admin');
});

test('creates an application session from an OIDC identity', () => {
  const session = createOidcAuthSession({
    displayName: 'Reader',
    subject: 'stable-user-id',
    username: 'reader',
  }, {
    KOYOMI_SECRET_KEY: 'test-secret-key',
  });

  assert.equal(session.displayName, 'Reader');
  assert.equal(session.username, 'reader');
  assert.ok(session.csrfToken);
  assert.ok(session.token);
});

test('rejects invalid auth credentials', () => {
  const passwordHash = createAuthPasswordHash('secret');

  assert.throws(
    () => createAuthSession(
      {password: 'wrong', username: 'admin'},
      {
        KOYOMI_AUTH_PASSWORD_HASH: passwordHash,
        KOYOMI_AUTH_USERNAME: 'admin',
      },
    ),
    InvalidAuthCredentialsError,
  );
});

test('rejects auth when credentials are not configured', () => {
  assert.throws(
    () => createAuthSession(
      {password: 'secret', username: 'admin'},
      {},
    ),
    AuthNotConfiguredError,
  );
});

test('rejects auth when password hash is invalid', () => {
  assert.throws(
    () => createAuthSession(
      {password: 'secret', username: 'admin'},
      {
        KOYOMI_AUTH_PASSWORD_HASH: 'invalid-hash',
        KOYOMI_AUTH_USERNAME: 'admin',
      },
    ),
    AuthNotConfiguredError,
  );
});
