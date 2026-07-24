import assert from 'node:assert/strict';
import test from 'node:test';

import {readReturnTo} from './oidcAuthRoutes.js';

test('accepts only relative OIDC return targets', () => {
  assert.equal(readReturnTo('/library?view=grid#current'), '/library?view=grid#current');
  assert.equal(readReturnTo('https://attacker.example.test'), '/');
  assert.equal(readReturnTo('//attacker.example.test/path'), '/');
  assert.equal(readReturnTo(['/library']), '/');
});
