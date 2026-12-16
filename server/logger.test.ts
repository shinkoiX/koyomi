import assert from 'node:assert/strict';
import test from 'node:test';

import {sanitizeRequestPath} from './logger.js';

test('redacts sensitive request query values while keeping operational pagination', () => {
  assert.equal(
    sanitizeRequestPath('/api/directories?path=%2Fprivate%2Fbooks&limit=20&q=secret'),
    '/api/directories?path=redacted&limit=20&q=redacted',
  );
  assert.equal(
    sanitizeRequestPath('/api/assets/covers/cover.webp?_exp=1700000000&_sig=secret-signature'),
    '/api/assets/covers/cover.webp?_exp=1700000000&_sig=redacted',
  );
});
