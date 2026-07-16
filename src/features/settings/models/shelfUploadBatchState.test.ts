import assert from 'node:assert/strict';
import test from 'node:test';

import {updateUploadBatchItem} from './shelfUploadBatchState';

test('updates one upload batch item without mutating neighboring items', () => {
  const firstFile = new File(['a'], 'a.epub');
  const secondFile = new File(['b'], 'b.epub');
  const batch = [
    {
      error: null,
      file: firstFile,
      id: 'first',
      maxUploadAttempts: 3,
      size: 1,
      sourcePath: 'a.epub',
      status: 'pending' as const,
      storedPath: '',
      uploadedBytes: 0,
      uploadAttempt: 0,
      uploadProgress: 0,
    },
    {
      error: null,
      file: secondFile,
      id: 'second',
      maxUploadAttempts: 3,
      size: 1,
      sourcePath: 'b.epub',
      status: 'pending' as const,
      storedPath: '',
      uploadedBytes: 0,
      uploadAttempt: 0,
      uploadProgress: 0,
    },
  ];

  const updated = updateUploadBatchItem(batch, 1, {status: 'success', uploadProgress: 1});

  assert.equal(updated[0], batch[0]);
  assert.notEqual(updated[1], batch[1]);
  assert.equal(updated[1].status, 'success');
  assert.equal(updated[1].uploadProgress, 1);
});
