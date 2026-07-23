import assert from 'node:assert/strict';
import test from 'node:test';

import {
  canCoordinateReaderCrossPageSelection,
  getReaderSelectionScrollIntent,
} from './readerCrossPageSelection';

const frameRect = {
  bottom: 1100,
  height: 1000,
  left: 200,
  right: 1000,
  top: 100,
  width: 800,
};

test('keeps selection stationary inside either center reading zone', () => {
  assert.deepEqual(getReaderSelectionScrollIntent(
    'horizontal',
    frameRect,
    {x: 600, y: 600},
  ), {
    direction: 0,
    intensity: 0,
  });
  assert.deepEqual(getReaderSelectionScrollIntent(
    'vertical',
    frameRect,
    {x: 600, y: 600},
  ), {
    direction: 0,
    intensity: 0,
  });
});

test('coordinates cross-page selection for either stationary page flow', () => {
  assert.equal(canCoordinateReaderCrossPageSelection('horizontal', false), true);
  assert.equal(canCoordinateReaderCrossPageSelection('horizontal', true), false);
  assert.equal(canCoordinateReaderCrossPageSelection('vertical', false), true);
  assert.equal(canCoordinateReaderCrossPageSelection('vertical', true), false);
});

test('scales horizontal selection auto-scroll toward the top and bottom edges', () => {
  assert.deepEqual(getReaderSelectionScrollIntent(
    'horizontal',
    frameRect,
    {x: 600, y: 100},
  ), {
    direction: -1,
    intensity: 1,
  });
  assert.deepEqual(getReaderSelectionScrollIntent(
    'horizontal',
    frameRect,
    {x: 600, y: 1100},
  ), {
    direction: 1,
    intensity: 1,
  });
  assert.deepEqual(getReaderSelectionScrollIntent(
    'horizontal',
    frameRect,
    {x: 600, y: 260},
  ), {
    direction: -1,
    intensity: 0.5,
  });
  assert.deepEqual(getReaderSelectionScrollIntent(
    'horizontal',
    frameRect,
    {x: 600, y: 940},
  ), {
    direction: 1,
    intensity: 0.5,
  });
});

test('scales vertical selection forward toward the left edge and backward toward the right', () => {
  assert.deepEqual(getReaderSelectionScrollIntent(
    'vertical',
    frameRect,
    {x: 200, y: 600},
  ), {
    direction: 1,
    intensity: 1,
  });
  assert.deepEqual(getReaderSelectionScrollIntent(
    'vertical',
    frameRect,
    {x: 1000, y: 600},
  ), {
    direction: -1,
    intensity: 1,
  });
  assert.deepEqual(getReaderSelectionScrollIntent(
    'vertical',
    frameRect,
    {x: 328, y: 600},
  ), {
    direction: 1,
    intensity: 0.5,
  });
  assert.deepEqual(getReaderSelectionScrollIntent(
    'vertical',
    frameRect,
    {x: 872, y: 600},
  ), {
    direction: -1,
    intensity: 0.5,
  });
});
