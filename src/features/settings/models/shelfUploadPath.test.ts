import assert from 'node:assert/strict';
import test from 'node:test';

import {
  buildShelfUploadPathOptions,
  joinUploadTargetPath,
  normalizeNewUploadCollectionName,
} from './shelfUploadPath';

test('keeps upload source paths unchanged for the upload root', () => {
  assert.equal(joinUploadTargetPath('', 'book.epub'), 'book.epub');
});

test('prefixes file uploads with the selected collection', () => {
  assert.equal(joinUploadTargetPath('Series', 'book.epub'), 'Series/book.epub');
});

test('keeps folder upload structure inside the selected collection', () => {
  assert.equal(joinUploadTargetPath('Series', 'Vol1/book.epub'), 'Series/Vol1/book.epub');
});

test('prefixes manga file uploads with the selected collection path', () => {
  assert.equal(joinUploadTargetPath('Jump', 'onepiece-v1.cbz'), 'Jump/onepiece-v1.cbz');
});

test('keeps manga folder upload structure inside the selected collection path', () => {
  assert.equal(joinUploadTargetPath('Jump', 'OnePiece/vol1.cbz'), 'Jump/OnePiece/vol1.cbz');
});

test('includes upload root directories as selectable upload paths', () => {
  assert.deepEqual(
    buildShelfUploadPathOptions([], [
      {name: 'Sunday', relativePath: './library/uploads/manga/Sunday'},
      {name: 'Jump', relativePath: './library/uploads/manga/Jump'},
    ]),
    [
      {bookCount: null, id: 'directory:./library/uploads/manga/Jump', name: 'Jump'},
      {bookCount: null, id: 'directory:./library/uploads/manga/Sunday', name: 'Sunday'},
    ],
  );
});

test('keeps scanned upload collection metadata when a matching directory exists', () => {
  assert.deepEqual(
    buildShelfUploadPathOptions([
      {
        bookCount: 2,
        cover: '',
        covers: [],
        id: 'upload:Jump',
        name: 'Jump',
        sourceType: 'upload',
      },
    ], [
      {name: 'Jump', relativePath: './library/uploads/manga/Jump'},
    ]),
    [
      {bookCount: 2, id: 'collection:upload:Jump', name: 'Jump'},
    ],
  );
});

test('accepts first-level collection names', () => {
  assert.deepEqual(normalizeNewUploadCollectionName(' Series '), {
    success: true,
    collectionName: 'Series',
  });
});

test('rejects invalid collection names', () => {
  assert.deepEqual(normalizeNewUploadCollectionName(''), {success: false});
  assert.deepEqual(normalizeNewUploadCollectionName('.'), {success: false});
  assert.deepEqual(normalizeNewUploadCollectionName('..'), {success: false});
  assert.deepEqual(normalizeNewUploadCollectionName('Series/Vol1'), {success: false});
  assert.deepEqual(normalizeNewUploadCollectionName('Series\\Vol1'), {success: false});
});
