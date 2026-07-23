import assert from 'node:assert/strict';
import test from 'node:test';

import {
  canCoordinateReaderCrossPageSelection,
  getReaderSelectionScrollIntent,
} from './readerCrossPageSelection';

const frameRect = {
  bottom: 1100,
  height: 1000,
  top: 100,
};

test('keeps selection stationary inside the center reading zone', () => {
  assert.deepEqual(getReaderSelectionScrollIntent(frameRect, 600), {
    direction: 0,
    intensity: 0,
  });
});

test('coordinates cross-page selection only for stationary horizontal page turn', () => {
  assert.equal(canCoordinateReaderCrossPageSelection('horizontal', false), true);
  assert.equal(canCoordinateReaderCrossPageSelection('horizontal', true), false);
  assert.equal(canCoordinateReaderCrossPageSelection('vertical', false), false);
});

test('scales selection auto-scroll intensity toward the frame edges', () => {
  assert.deepEqual(getReaderSelectionScrollIntent(frameRect, 100), {
    direction: -1,
    intensity: 1,
  });
  assert.deepEqual(getReaderSelectionScrollIntent(frameRect, 1100), {
    direction: 1,
    intensity: 1,
  });
  assert.deepEqual(getReaderSelectionScrollIntent(frameRect, 260), {
    direction: -1,
    intensity: 0.5,
  });
  assert.deepEqual(getReaderSelectionScrollIntent(frameRect, 940), {
    direction: 1,
    intensity: 0.5,
  });
});
