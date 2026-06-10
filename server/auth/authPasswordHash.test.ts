import assert from 'node:assert/strict';
import test from 'node:test';

import {createAuthPasswordHash, verifyAuthPasswordHash} from './authPasswordHash.js';

test('creates and verifies auth password hashes', () => {
  const passwordHash = createAuthPasswordHash('correct horse battery staple');

  assert.match(passwordHash, /^pbkdf2_sha256\$\d+\$[A-Za-z0-9_-]+\$[A-Za-z0-9_-]+$/);
  assert.equal(verifyAuthPasswordHash('correct horse battery staple', passwordHash), true);
  assert.equal(verifyAuthPasswordHash('wrong password', passwordHash), false);
});

test('rejects invalid auth password hash formats', () => {
  assert.throws(
    () => verifyAuthPasswordHash('password', 'not-a-password-hash'),
    /Invalid auth password hash format/,
  );
});
