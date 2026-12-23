import assert from 'node:assert/strict';
import test from 'node:test';

import {anchoredSource, mangaDirectory, sourceOffset} from './readerDirectory';
import type {MangaReaderPayload} from '@/features/library/models/types';
import {
  findMangaDisplayPageIndexBySourcePage,
  getMangaDisplayPageSourceOffset,
  getMangaDisplayPageSourceIndex,
  getMangaLayoutRestoreTarget,
  getMangaSourcePageProgress,
  getVisibleMangaDisplayPageIndex,
} from './mangaReaderPagePosition';

test('maps manga display pages to source image page progress', () => {
  const doublePageReaderData = createMangaReaderPayload([
    [0],
    [1, 2],
    [3, 4],
  ]);
  const singlePageReaderData = createMangaReaderPayload([
    [0],
    [1],
    [2],
    [3],
    [4],
  ]);

  assert.equal(getMangaDisplayPageSourceIndex(doublePageReaderData, 2), 3);
  assert.equal(getMangaSourcePageProgress(doublePageReaderData, 2), 1);
  assert.equal(findMangaDisplayPageIndexBySourcePage(singlePageReaderData, 3), 3);
  assert.equal(getVisibleMangaDisplayPageIndex({
    currentPageIndex: 10,
    isReaderDataCurrent: true,
    pendingRestoreSourcePageIndex: 3,
    pendingRestoreSourcePageOffset: 0,
    readerData: doublePageReaderData,
  }), 2);
});

test('a late layout setting cannot replace saved progress before the reader loads', () => {
  assert.equal(getMangaLayoutRestoreTarget(null, 0), null);
  const split = createMangaReaderPayload([[0], [1], [1], [2]]);
  assert.deepEqual(getMangaLayoutRestoreTarget(split, 2), {pageIndex: 1, pageOffset: 1});
});

test('treats the only source page in a manga volume as complete', () => {
  const singleSourcePageReaderData = createMangaReaderPayload([[0]]);

  assert.equal(getMangaSourcePageProgress(singleSourcePageReaderData, 0), 1);
});

test('restores the later split page for a shared source image page', () => {
  const singlePageReaderData = createMangaReaderPayload([
    [0],
    [1],
    [1],
    [2],
  ]);

  assert.equal(getMangaDisplayPageSourceIndex(singlePageReaderData, 2), 1);
  assert.equal(getMangaDisplayPageSourceOffset(singlePageReaderData, 2), 1);
  assert.equal(findMangaDisplayPageIndexBySourcePage(singlePageReaderData, 1, 1), 2);
  assert.equal(getVisibleMangaDisplayPageIndex({
    currentPageIndex: 0,
    isReaderDataCurrent: true,
    pendingRestoreSourcePageIndex: 1,
    pendingRestoreSourcePageOffset: 1,
    readerData: singlePageReaderData,
  }), 2);
});

test('a chapter on the second half of a spread keeps its source anchor and volume identity', () => {
  const reader = createMangaReaderPayload([[0], [1, 2], [3]]);
  const target = {title: 'Scene two', chapterId: reader.selectedVolumeId, index: 2};
  reader.volumes = [
    {id: reader.selectedVolumeId, title: 'Volume 1', navigation: [target], order: 0},
    {id: 'second', title: 'Volume 2', order: 1},
  ];
  const display = findMangaDisplayPageIndexBySourcePage(reader, target.index);
  assert.equal(display, 1);
  assert.equal(anchoredSource(reader, display, target), 2);
  assert.equal(anchoredSource(reader, 2, target), 3);
  const directory = mangaDirectory(reader, 2);
  assert.equal(directory.entries[0].isActive, true);
  assert.equal(directory.entries[1].id, 'second');
  assert.deepEqual(directory.targets.get(directory.entries[0].id), target);
  assert.equal(sourceOffset('left', 'rightToLeft'), 1);
  assert.equal(sourceOffset('left', 'leftToRight'), 0);
});

function createMangaReaderPayload(sourcePageIndexes: number[][]): MangaReaderPayload {
  return {
    author: '',
    bookId: 'book-id',
    contentRevision: 'revision',
    pages: sourcePageIndexes.map((pageSourcePageIndexes, index) => ({
      height: 1_600,
      imageUrl: `page-${index}.webp`,
      index,
      sourcePageIndexes: pageSourcePageIndexes,
      width: 1_100,
    })),
    readerKind: 'manga',
    selectedVolumeId: 'volume-id',
    selectedVolumeTitle: 'Volume',
    title: 'Book',
    volumes: [],
  };
}
