import assert from 'node:assert/strict';
import test from 'node:test';

import {
  maximumTemporaryEpubBatchCount,
  selectTemporaryEpubFiles,
} from './temporaryEpubFileSelection';

test('keeps EPUB files from mixed file and folder selections', () => {
  const files = [
    new File(['book'], 'first.epub'),
    new File(['image'], 'cover.jpg'),
    new File(['book'], 'SECOND.EPUB'),
  ];

  assert.deepEqual(
    selectTemporaryEpubFiles(files).map((file) => file.name),
    ['first.epub', 'SECOND.EPUB'],
  );
});

test('keeps each temporary EPUB batch below fifty books', () => {
  assert.throws(
    () => selectTemporaryEpubFiles(
      Array.from(
        {length: maximumTemporaryEpubBatchCount + 1},
        (_, index) => new File(['book'], `${index}.epub`),
      ),
    ),
    /up to 49/,
  );
  assert.throws(
    () => selectTemporaryEpubFiles([new File(['image'], 'cover.jpg')]),
    /No EPUB files/,
  );
});
