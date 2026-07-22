import assert from 'node:assert/strict';
import test from 'node:test';

import {fitReaderImageDimensions} from './readerIllustrationLayout';

test('keeps an illustration at its intrinsic size when it fits the page', () => {
  assert.deepEqual(
    fitReaderImageDimensions({height: 180, width: 320}, 600, 800),
    {height: 180, width: 320},
  );
});

test('scales an illustration proportionally to both page bounds', () => {
  assert.deepEqual(
    fitReaderImageDimensions({height: 1_800, width: 1_200}, 600, 700),
    {height: 700, width: 466.666},
  );
  assert.deepEqual(
    fitReaderImageDimensions({height: 600, width: 1_200}, 500, 700),
    {height: 250, width: 500},
  );
});
