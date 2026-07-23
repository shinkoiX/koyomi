import assert from 'node:assert/strict';
import test from 'node:test';

import {getReaderSelectionTextRange} from './readerDomSelection';

test('selects the complete word containing the caret', () => {
  assert.deepEqual(getReaderSelectionTextRange('hello reader', 2), {
    end: 5,
    start: 0,
  });
  assert.deepEqual(getReaderSelectionTextRange('hello reader', 8), {
    end: 12,
    start: 6,
  });
});

test('falls back to a grapheme for punctuation and emoji', () => {
  assert.deepEqual(getReaderSelectionTextRange('hello, reader', 5), {
    end: 6,
    start: 5,
  });
  assert.deepEqual(getReaderSelectionTextRange('A👨‍👩‍👧‍👦B', 2), {
    end: 12,
    start: 1,
  });
});

test('clamps caret offsets to selectable text', () => {
  assert.deepEqual(getReaderSelectionTextRange('reader', -10), {
    end: 6,
    start: 0,
  });
  assert.deepEqual(getReaderSelectionTextRange('reader', 99), {
    end: 6,
    start: 0,
  });
  assert.equal(getReaderSelectionTextRange('', 0), null);
});
