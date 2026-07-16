import assert from 'node:assert/strict';
import test from 'node:test';

import {
  evaluateClientPerformanceBudget,
  formatClientAssetSize,
  type ClientAssetSizes,
} from './clientPerformanceBudget';

test('accepts client assets within every raw and gzip budget', () => {
  assert.deepEqual(evaluateClientPerformanceBudget(
    createAssetSizes({
      javascript: {gzipBytes: 200, rawBytes: 800},
      stylesheet: {gzipBytes: 20, rawBytes: 80},
    }),
    createAssetSizes({
      javascript: {gzipBytes: 250, rawBytes: 900},
      stylesheet: {gzipBytes: 25, rawBytes: 100},
    }),
  ), []);
});

test('reports each client asset budget regression independently', () => {
  assert.deepEqual(evaluateClientPerformanceBudget(
    createAssetSizes({
      javascript: {gzipBytes: 260, rawBytes: 901},
      stylesheet: {gzipBytes: 20, rawBytes: 80},
    }),
    createAssetSizes({
      javascript: {gzipBytes: 250, rawBytes: 900},
      stylesheet: {gzipBytes: 25, rawBytes: 100},
    }),
  ), [
    {
      actualBytes: 901,
      assetKind: 'javascript',
      limitBytes: 900,
      metric: 'rawBytes',
    },
    {
      actualBytes: 260,
      assetKind: 'javascript',
      limitBytes: 250,
      metric: 'gzipBytes',
    },
  ]);
});

test('formats performance budget sizes using build output units', () => {
  assert.equal(formatClientAssetSize(232_960), '232.96 kB');
});

function createAssetSizes(sizes: ClientAssetSizes) {
  return sizes;
}
