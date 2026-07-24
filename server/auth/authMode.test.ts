import assert from 'node:assert/strict';
import test from 'node:test';

import {getAuthMode} from './authMode.js';

test('uses local authentication by default and accepts oidc mode', () => {
  assert.equal(getAuthMode({}), 'local');
  assert.equal(getAuthMode({KOYOMI_AUTH_MODE: ' OIDC '}), 'oidc');
});

test('rejects unsupported authentication modes', () => {
  assert.throws(
    () => getAuthMode({KOYOMI_AUTH_MODE: 'both'}),
    /KOYOMI_AUTH_MODE must be either local or oidc/,
  );
});
