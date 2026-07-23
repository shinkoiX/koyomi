import assert from 'node:assert/strict';
import test from 'node:test';

import {
  clampReaderSelectionMenuPosition,
  getReaderSelectionMenuWidth,
} from './readerSelectionMenuPosition';

test('clamps the selection menu inside viewport margins', () => {
  assert.equal(clampReaderSelectionMenuPosition(-20, 200, 800), 12);
  assert.equal(clampReaderSelectionMenuPosition(300, 200, 800), 300);
  assert.equal(clampReaderSelectionMenuPosition(700, 200, 800), 588);
});

test('sizes the selection menu for visible actions and narrow viewports', () => {
  assert.equal(getReaderSelectionMenuWidth(2, 86, 390), 190);
  assert.equal(getReaderSelectionMenuWidth(4, 104, 390), 366);
  assert.equal(getReaderSelectionMenuWidth(0, 104, 260), 236);
});
