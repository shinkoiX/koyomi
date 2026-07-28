import assert from 'node:assert/strict';
import test from 'node:test';

import {appRoutes} from './paths';

test('builds hidden temporary EPUB routes with encoded document identifiers', () => {
  assert.equal(appRoutes.temporaryEpubs, '/temp');
  assert.equal(
    appRoutes.temporaryEpubReader('document/id'),
    '/read/temporary/document%2Fid',
  );
});
