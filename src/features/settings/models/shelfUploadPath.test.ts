import assert from 'node:assert/strict';
import test from 'node:test';

import {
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
