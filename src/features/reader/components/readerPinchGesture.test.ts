import assert from 'node:assert/strict';
import test from 'node:test';

import {
  getReaderPinchState,
  trackReaderTouchPointer,
  type ReaderTouchPoint,
} from './readerPinchGesture';

test('starts a new primary touch sequence without stale pointers from a lost pointer end', () => {
  const touchPoints = new Map<number, ReaderTouchPoint>([
    [41, {x: 120, y: 240}],
  ]);

  trackReaderTouchPointer(touchPoints, 52, {x: 160, y: 280}, true);

  assert.deepEqual([...touchPoints.entries()], [
    [52, {x: 160, y: 280}],
  ]);
  assert.equal(getReaderPinchState(touchPoints), null);
});

test('retains both pointers while tracking an existing touch sequence', () => {
  const touchPoints = new Map<number, ReaderTouchPoint>([
    [41, {x: 120, y: 240}],
  ]);

  trackReaderTouchPointer(touchPoints, 52, {x: 180, y: 320}, false);

  assert.deepEqual(getReaderPinchState(touchPoints), {
    centerX: 150,
    centerY: 280,
    distance: 100,
  });
});
