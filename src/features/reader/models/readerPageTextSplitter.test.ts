import assert from 'node:assert/strict';
import test from 'node:test';

import {
  getReaderGraphemeBreakOffsets,
  resolveReaderVisualLineBreakOffset,
} from './readerPageTextSplitter';

test('keeps every complete visual line that fits on the current page', () => {
  assert.equal(resolveReaderVisualLineBreakOffset({
    fittingBreakOffset: 20,
    hasLeadingNodes: true,
    safeBreakOffsets: [10, 20, 30],
    visualLineRange: {end: 20, start: 10},
  }), 20);
});

test('moves an incomplete visual line to the next page', () => {
  assert.equal(resolveReaderVisualLineBreakOffset({
    fittingBreakOffset: 25,
    hasLeadingNodes: true,
    safeBreakOffsets: [10, 20, 25, 30],
    visualLineRange: {end: 30, start: 20},
  }), 20);
});

test('moves the first visual line when none of it fits after leading content', () => {
  assert.equal(resolveReaderVisualLineBreakOffset({
    fittingBreakOffset: 8,
    hasLeadingNodes: true,
    safeBreakOffsets: [4, 8, 12],
    visualLineRange: {end: 12, start: 0},
  }), null);
});

test('makes progress when one visual line is taller than an empty page', () => {
  assert.equal(resolveReaderVisualLineBreakOffset({
    fittingBreakOffset: 8,
    hasLeadingNodes: false,
    safeBreakOffsets: [4, 8, 12],
    visualLineRange: {end: 12, start: 0},
  }), 8);
});

test('keeps extended grapheme clusters indivisible', () => {
  assert.deepEqual(getReaderGraphemeBreakOffsets('Aか\u3099👩‍👩‍👧‍👦'), [1, 3, 14]);
});
