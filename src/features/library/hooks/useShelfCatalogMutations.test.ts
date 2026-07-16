import assert from 'node:assert/strict';
import test from 'node:test';

import {summarizeScanResults} from './useShelfCatalogMutations';

test('summarizes multiple shelf scans for notification payloads', () => {
  const summary = summarizeScanResults([
    createScanResult({importedBookCount: 2, scannedFileCount: 3}),
    createScanResult({errors: ['failed'], missingFileCount: 1, scannedFileCount: 4}),
  ]);

  assert.equal(summary.scannedFileCount, 7);
  assert.equal(summary.importedBookCount, 2);
  assert.equal(summary.missingFileCount, 1);
  assert.equal(summary.errorCount, 1);
});

function createScanResult(overrides: Partial<ReturnType<typeof createScanResultBase>>) {
  return {...createScanResultBase(), ...overrides};
}

function createScanResultBase() {
  return {
    duplicateFileCount: 0,
    errors: [] as string[],
    importedBookCount: 0,
    missingFileCount: 0,
    scannedFileCount: 0,
    skippedFileCount: 0,
    unchangedFileCount: 0,
    updatedFileCount: 0,
  };
}
