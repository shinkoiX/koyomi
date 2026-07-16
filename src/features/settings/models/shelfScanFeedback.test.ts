import assert from 'node:assert/strict';
import test from 'node:test';

import {formatShelfScanFeedback} from './shelfScanFeedback';

test('formats shelf scan feedback with pluralized optional counts', () => {
  const feedback = formatShelfScanFeedback([{
    duplicateFileCount: 2,
    errors: ['failed'],
    importedBookCount: 1,
    missingFileCount: 0,
    scannedFileCount: 3,
    skippedFileCount: 0,
    unchangedFileCount: 1,
    updatedFileCount: 0,
  }], 1);

  assert.equal(feedback.tone, 'muted');
  assert.match(feedback.message, /1 shelf scanned/);
  assert.match(feedback.message, /2 duplicate files/);
  assert.match(feedback.message, /1 error/);
});
