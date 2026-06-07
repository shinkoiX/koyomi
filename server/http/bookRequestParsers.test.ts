import assert from 'node:assert/strict';
import test from 'node:test';

import {parseReaderChapterBatchInput, readerChapterBatchLimit} from './bookRequestParsers.js';

test('parses reader chapter batch input', () => {
  assert.deepEqual(parseReaderChapterBatchInput({chapterIds: ['chapter-1', 'chapter-2']}), {
    success: true,
    data: {
      chapterIds: ['chapter-1', 'chapter-2'],
    },
  });
});

test('rejects invalid reader chapter batch input', () => {
  assert.equal(parseReaderChapterBatchInput({}).success, false);
  assert.equal(parseReaderChapterBatchInput({chapterIds: []}).success, false);
  assert.equal(parseReaderChapterBatchInput({chapterIds: ['chapter-1', '']}).success, false);
  assert.equal(parseReaderChapterBatchInput({chapterIds: ['chapter-1', 2]}).success, false);
  assert.equal(
    parseReaderChapterBatchInput({
      chapterIds: Array.from({length: readerChapterBatchLimit + 1}, (_, index) => `chapter-${index}`),
    }).success,
    false,
  );
});

test('accepts the maximum reader chapter batch size', () => {
  assert.equal(
    parseReaderChapterBatchInput({
      chapterIds: Array.from({length: readerChapterBatchLimit}, (_, index) => `chapter-${index}`),
    }).success,
    true,
  );
});
