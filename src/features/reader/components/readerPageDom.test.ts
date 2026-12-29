import assert from 'node:assert/strict';
import test from 'node:test';

import {snapReaderPageOffsetToDevicePixel} from './readerPageDom';

test('snaps reader page track offsets to exact physical device pixels', () => {
  assert.equal(snapReaderPageOffsetToDevicePixel(257.2, 1), 257);
  assert.equal(snapReaderPageOffsetToDevicePixel(-308.6, 1), -309);
  assert.equal(snapReaderPageOffsetToDevicePixel(100.3, 2), 100.5);
  assert.equal(snapReaderPageOffsetToDevicePixel(117.31, 2.625) * 2.625, 308);
  assert.equal(snapReaderPageOffsetToDevicePixel(-42.19, 2.75) * 2.75, -116);
  assert.equal(snapReaderPageOffsetToDevicePixel(85.67, 3) * 3, 257);
});

test('normalizes negative zero, non-finite offsets, and invalid device pixel ratios', () => {
  assert.equal(Object.is(snapReaderPageOffsetToDevicePixel(-0.1, 1), -0), false);
  assert.equal(snapReaderPageOffsetToDevicePixel(-0.1, 1), 0);
  assert.equal(snapReaderPageOffsetToDevicePixel(Number.NaN, 2), 0);
  assert.equal(snapReaderPageOffsetToDevicePixel(Number.POSITIVE_INFINITY, 2), 0);
  assert.equal(snapReaderPageOffsetToDevicePixel(12.4, 0), 12);
  assert.equal(snapReaderPageOffsetToDevicePixel(12.6, Number.NaN), 13);
});
