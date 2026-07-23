import assert from 'node:assert/strict';
import test from 'node:test';

import {
  createShelfCoverCollageAsset,
  getShelfCoverCollageFileName,
} from './shelfCoverCollageAssets.js';

test('describes one versioned collage image for a four-cover round', () => {
  const covers = [
    '/api/assets/covers/a.thumb.webp',
    '/api/assets/covers/b.thumb.webp',
    '/api/assets/covers/c.thumb.webp',
    '/api/assets/covers/d.thumb.webp',
  ];
  const collage = createShelfCoverCollageAsset(covers, 'portrait');
  const fileName = getShelfCoverCollageFileName(covers, 'portrait');
  const url = new URL(collage.cover, 'http://koyomi.test');

  assert.equal(url.pathname, `/api/assets/shelf-cover-collages/${fileName}`);
  assert.equal(url.searchParams.get('variant'), 'portrait');
  assert.deepEqual(url.searchParams.getAll('source'), covers);
  assert.deepEqual(collage.covers, covers);
});

test('repeats two or three sources inside the image while keeping unique rotation metadata', () => {
  const covers = [
    '/api/assets/covers/a.thumb.webp',
    '/api/assets/covers/b.thumb.webp',
    '/api/assets/covers/c.thumb.webp',
  ];
  const collage = createShelfCoverCollageAsset(covers, 'landscape');
  const url = new URL(collage.cover, 'http://koyomi.test');

  assert.deepEqual(url.searchParams.getAll('source'), [...covers, covers[0]]);
  assert.deepEqual(collage.covers, covers);
});

test('keeps a single cover as one full-card image', () => {
  const cover = '/api/assets/covers/a.thumb.webp';

  assert.deepEqual(createShelfCoverCollageAsset([cover], 'portrait'), {
    cover,
    covers: [cover],
  });
});
