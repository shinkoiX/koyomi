import assert from 'node:assert/strict';
import test from 'node:test';

import JSZip from 'jszip';

import {ZipArchiveCache} from './zipArchiveCache.js';

test('deduplicates concurrent archive loads and invalidates older source revisions', async () => {
  let loadCount = 0;
  const cache = new ZipArchiveCache({
    loadArchive: async (filePath) => {
      loadCount += 1;
      const archive = new JSZip();

      archive.file('version.txt', filePath);
      return archive;
    },
    maxEntries: 4,
    maxSourceBytes: 1024,
  });
  const firstRevision = {
    cacheKey: 'book-file:revision-1',
    filePath: 'revision-1.epub',
    sourceBytes: 100,
    sourceId: 'book-file',
  };
  const [firstLoad, concurrentLoad] = await Promise.all([
    cache.get(firstRevision),
    cache.get(firstRevision),
  ]);

  assert.equal(firstLoad, concurrentLoad);
  assert.equal(loadCount, 1);
  assert.equal(cache.entryCount, 1);
  assert.equal(cache.sourceBytes, 100);

  const secondLoad = await cache.get({
    ...firstRevision,
    cacheKey: 'book-file:revision-2',
    filePath: 'revision-2.epub',
    sourceBytes: 120,
  });

  assert.notEqual(secondLoad, firstLoad);
  assert.equal(loadCount, 2);
  assert.equal(cache.entryCount, 1);
  assert.equal(cache.sourceBytes, 120);
});

test('evicts least recently used archives within entry and byte budgets', async () => {
  let loadCount = 0;
  const cache = new ZipArchiveCache({
    loadArchive: async () => {
      loadCount += 1;
      return new JSZip();
    },
    maxEntries: 1,
    maxSourceBytes: 100,
  });
  const firstArchive = {
    cacheKey: 'first:1',
    filePath: 'first.cbz',
    sourceBytes: 60,
    sourceId: 'first',
  };

  await cache.get(firstArchive);
  await cache.get({
    cacheKey: 'second:1',
    filePath: 'second.cbz',
    sourceBytes: 60,
    sourceId: 'second',
  });
  await cache.get(firstArchive);

  assert.equal(loadCount, 3);
  assert.equal(cache.entryCount, 1);
  assert.equal(cache.sourceBytes, 60);
});
