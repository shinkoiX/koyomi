import assert from 'node:assert/strict';
import test from 'node:test';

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
