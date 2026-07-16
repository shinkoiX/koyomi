import assert from 'node:assert/strict';
import test from 'node:test';

import {sanitizeRequestPath} from './logger.js';

test('redacts sensitive request query values while keeping operational pagination', () => {
  assert.equal(
    sanitizeRequestPath('/api/directories?path=%2Fprivate%2Fbooks&limit=20&q=secret'),
    '/api/directories?path=redacted&limit=20&q=redacted',
  );
});
