import assert from 'node:assert/strict';
import test from 'node:test';

import type {ShelfRecord} from '../types.js';
import {inferNovelSeries} from './novelSeries.js';

const shelf: ShelfRecord = {
  id: 'shelf', name: 'Novels', bookType: 'NovelPublished', uploadsPath: './uploads',
  watchedPath: './watch', createdAt: '', updatedAt: '',
};

function infer(items: Array<{title: string; folder?: string; name?: string; watched?: boolean}>) {
  const books = items.map(({title}, id) => ({id: String(id), title}));
  const files = items.map(({folder = '', title, name, watched}, id) => {
    const fileName = (name ?? title) + '.epub';
    const root = watched ? shelf.watchedPath : shelf.uploadsPath;
    return {
      bookId: String(id), fileName, sourceType: watched ? 'watch' as const : 'upload' as const,
      storedPath: [root, folder, fileName].filter(Boolean).join('/'),
    };
  });
  return inferNovelSeries(shelf, files, books);
}

test('novel volumes retain their natural numerical order before extras', () => {
  const series = infer(['Garden', 'Garden １０', 'Garden ３', 'Garden 2', 'Garden 4', 'Garden: Extra']
    .map((title) => ({title, folder: 'Garden Vol. 1-10'})));
  const sorted = [...series].map(([id, entry]) => ({id, ...entry}))
    .sort((a, b) => (a.position ?? Infinity) - (b.position ?? Infinity));
  assert.equal(new Set(sorted.map((entry) => entry.key)).size, 1);
  assert.deepEqual(sorted.map((item) => item.position), [1, 2, 3, 4, 10, undefined]);
});

test('keeps zero and fractional positions including full-width labels', () => {
  const books = infer(['Garden 第０巻', 'Garden 第０．５巻', 'Garden １', 'Garden Vol. 1.5', 'Garden ２']
    .map((title) => ({title})));
  assert.deepEqual([...books.values()].map((item) => item.position), [0, 0.5, 1, 1.5, 2]);
  assert.equal(new Set([...books.values()].map((item) => item.key)).size, 1);
});

test('matches Roman numerals, unnumbered first books and volume labels in filenames', () => {
  const series = infer([
    {title: 'River Valley'},
    {title: 'River II Valley'},
    {title: 'River IX Valley (Imprint)'},
    {title: 'The Arrival', folder: 'Maps', name: '[Author] Maps 第３巻'},
    {title: 'The Road', folder: 'Maps', name: 'Volume 04'},
  ]);
  assert.deepEqual([...series.values()].map((item) => item.position), [1, 2, 9, 3, 4]);
  assert.equal(series.get('0')?.key, series.get('2')?.key);
  assert.equal(series.get('3')?.key, series.get('4')?.key);
  assert.notEqual(series.get('0')?.key, series.get('3')?.key);
});

test('keeps unrelated books, different source roots and different directories separate', () => {
  const series = infer([
    {title: 'Cloud', folder: 'Fiction'}, {title: 'Wind', folder: 'Fiction'},
    {title: 'Journey 1', folder: 'Journey'}, {title: 'Journey 2', folder: 'Journey', watched: true},
    {title: 'Journey 3', folder: 'Archive/Journey'},
    {title: 'Paper'}, {title: 'Water'},
  ]);
  assert.equal(series.size, 0);
});
