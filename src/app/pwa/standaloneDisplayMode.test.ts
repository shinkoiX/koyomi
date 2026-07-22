import assert from 'node:assert/strict';
import test from 'node:test';

import {resolveStandaloneDisplayMode} from './standaloneDisplayMode';

test('detects installed display mode through the display-mode media query', () => {
  assert.equal(resolveStandaloneDisplayMode(true, undefined), true);
});

test('detects installed display mode through the iOS standalone flag', () => {
  assert.equal(resolveStandaloneDisplayMode(false, true), true);
});

test('keeps fullscreen controls available in a regular browser tab', () => {
  assert.equal(resolveStandaloneDisplayMode(false, false), false);
});
