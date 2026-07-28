import assert from 'node:assert/strict';
import test from 'node:test';

import {getReaderTextSegmentCaretOffset} from './readerDomTextHitTesting';

const rect = {
  bottom: 40,
  left: 10,
  right: 30,
  top: 20,
};

test('chooses the nearest horizontal text boundary', () => {
  assert.equal(getReaderTextSegmentCaretOffset({
    endOffset: 6,
    isRightToLeft: false,
    isVertical: false,
    rect,
    startOffset: 5,
    x: 14,
    y: 30,
  }), 5);
  assert.equal(getReaderTextSegmentCaretOffset({
    endOffset: 6,
    isRightToLeft: false,
    isVertical: false,
    rect,
    startOffset: 5,
    x: 26,
    y: 30,
  }), 6);
});

test('reverses horizontal text boundaries for right-to-left text', () => {
  assert.equal(getReaderTextSegmentCaretOffset({
    endOffset: 6,
    isRightToLeft: true,
    isVertical: false,
    rect,
    startOffset: 5,
    x: 14,
    y: 30,
  }), 6);
});

test('chooses vertical text boundaries from the touch y coordinate', () => {
  assert.equal(getReaderTextSegmentCaretOffset({
    endOffset: 6,
    isRightToLeft: false,
    isVertical: true,
    rect,
    startOffset: 5,
    x: 20,
    y: 24,
  }), 5);
  assert.equal(getReaderTextSegmentCaretOffset({
    endOffset: 6,
    isRightToLeft: false,
    isVertical: true,
    rect,
    startOffset: 5,
    x: 20,
    y: 36,
  }), 6);
});
