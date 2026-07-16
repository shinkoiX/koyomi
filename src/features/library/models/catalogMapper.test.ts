import assert from 'node:assert/strict';
import test from 'node:test';

import {mapShelfDto} from './catalogMapper';

test('maps shelf API records into independent frontend models', () => {
  const dto = {
    bookType: 'Manga' as const,
    createdAt: '2026-01-01T00:00:00.000Z',
    id: 'shelf-1',
    name: 'Manga',
    updatedAt: '2026-01-02T00:00:00.000Z',
    uploadsPath: './library/manga',
    watchedPath: '',
  };
  const shelf = mapShelfDto(dto);

  assert.deepEqual(shelf, dto);
  assert.notEqual(shelf, dto);
});
