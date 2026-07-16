import assert from 'node:assert/strict';
import test from 'node:test';

import type {MangaReaderPayload} from '@/features/library/models/types';
import {
  createMangaReaderPayloadCache,
  mangaReaderPayloadCacheEntryLimit,
} from './mangaReaderPayloadCache';

test('evicts the least recently used manga payload above the entry limit', () => {
  const cache = createMangaReaderPayloadCache(3);

  cache.set(createPayload('volume-1'));
  cache.set(createPayload('volume-2'));
  cache.set(createPayload('volume-3'));
  assert.equal(cache.get('volume-1')?.selectedVolumeId, 'volume-1');
  cache.set(createPayload('volume-4'));

  assert.deepEqual(cache.getVolumeIds(), ['volume-3', 'volume-1', 'volume-4']);
  assert.equal(cache.get('volume-2'), null);
});

test('retains only the current and adjacent manga volume payloads', () => {
  const cache = createMangaReaderPayloadCache();

  for (let volumeIndex = 0; volumeIndex < 100; volumeIndex += 1) {
    const currentVolumeId = `volume-${volumeIndex}`;
    const previousVolumeId = volumeIndex > 0 ? `volume-${volumeIndex - 1}` : null;
    const nextVolumeId = volumeIndex < 99 ? `volume-${volumeIndex + 1}` : null;

    cache.set(createPayload(currentVolumeId));

    if (previousVolumeId) {
      cache.set(createPayload(previousVolumeId));
    }

    if (nextVolumeId) {
      cache.set(createPayload(nextVolumeId));
    }

    cache.retain(new Set([currentVolumeId, previousVolumeId, nextVolumeId].filter(Boolean) as string[]));
    assert.ok(cache.getEntryCount() <= mangaReaderPayloadCacheEntryLimit);
  }

  assert.deepEqual(new Set(cache.getVolumeIds()), new Set(['volume-98', 'volume-99']));
});

test('exports a bounded payload snapshot for adjacent page preloading', () => {
  const cache = createMangaReaderPayloadCache(2);

  cache.set(createPayload('volume-1'));
  cache.set(createPayload('volume-2'));
  cache.set(createPayload('volume-3'));

  assert.deepEqual(Object.keys(cache.toRecord()), ['volume-2', 'volume-3']);
});

function createPayload(selectedVolumeId: string): MangaReaderPayload {
  return {
    author: 'Reader',
    bookId: 'book-1',
    contentRevision: 'revision-1',
    pages: [],
    readerKind: 'manga',
    selectedVolumeId,
    selectedVolumeTitle: selectedVolumeId,
    title: 'Series',
    volumes: [],
  };
}
