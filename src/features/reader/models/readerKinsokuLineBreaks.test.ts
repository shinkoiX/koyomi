import assert from 'node:assert/strict';
import test from 'node:test';

import {getReaderKinsokuBreakOffsets} from './readerKinsokuLineBreaks';

test('places a line-break hint before the base character and closing punctuation', () => {
  const text = 'ちは先生のお知り合いということで？」';

  assert.deepEqual(getReaderKinsokuBreakOffsets(text), [text.indexOf('で')]);
});

test('groups Japanese small kana and nested closing punctuation with their base', () => {
  const text = 'これはきゃ？』」次です';

  assert.deepEqual(getReaderKinsokuBreakOffsets(text), [text.indexOf('き')]);
});

test('does not add hints for punctuation without a closing bracket', () => {
  assert.deepEqual(getReaderKinsokuBreakOffsets('これは本当です？！'), []);
});

test('returns UTF-16-safe offsets for extended grapheme clusters', () => {
  const text = '前🙂」後';

  assert.deepEqual(getReaderKinsokuBreakOffsets(text), [text.indexOf('🙂')]);
});
