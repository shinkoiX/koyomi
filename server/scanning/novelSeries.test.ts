import assert from 'node:assert/strict';
import test from 'node:test';

import type {ShelfRecord} from '../types.js';
import {inferNovelSeries, inferShelfSeries} from './novelSeries.js';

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

test('manga series inference groups folder volumes including unnumbered artbooks and root numbered files', () => {
  const mangaShelf: ShelfRecord = {
    id: 'manga', name: 'Manga', bookType: 'Manga', uploadsPath: './manga',
    watchedPath: '', createdAt: '', updatedAt: '',
  };
  const books = [
    {id: 'm1', title: '[Artist] Witch Vol 01'},
    {id: 'm2', title: '[Artist] Witch Vol 02'},
    {id: 'a1', title: '[Artist] Artbook Cuties'},
    {id: 'a2', title: '[Artist] Artbook Anniversary'},
    {id: 'r1', title: 'Solo 1'},
    {id: 'r2', title: 'Solo 2'},
    {id: 's1', title: '[Artist] Single Vol 01'},
  ];
  const files = [
    {bookId: 'm1', fileName: '[Artist] Witch Vol 01.epub', sourceType: 'upload' as const, storedPath: './manga/[Artist] Witch/[Artist] Witch Vol 01.epub'},
    {bookId: 'm2', fileName: '[Artist] Witch Vol 02', sourceType: 'upload' as const, storedPath: './manga/[Artist] Witch/[Artist] Witch Vol 02'},
    {bookId: 'a1', fileName: '[Artist] Artbook Cuties', sourceType: 'upload' as const, storedPath: './manga/[Artist] Artbooks/[Artist] Artbook Cuties'},
    {bookId: 'a2', fileName: '[Artist] Artbook Anniversary', sourceType: 'upload' as const, storedPath: './manga/[Artist] Artbooks/[Artist] Artbook Anniversary'},
    {bookId: 'r1', fileName: 'Solo 1.cbz', sourceType: 'upload' as const, storedPath: './manga/Solo 1.cbz'},
    {bookId: 'r2', fileName: 'Solo 2.cbz', sourceType: 'upload' as const, storedPath: './manga/Solo 2.cbz'},
    {bookId: 's1', fileName: '[Artist] Single Vol 01', sourceType: 'upload' as const, storedPath: './manga/[Artist] Single/[Artist] Single Vol 01'},
  ];

  const series = inferShelfSeries(mangaShelf, files, books);
  assert.equal(series.get('m1')?.name, 'Witch');
  assert.equal(series.get('m1')?.position, 1);
  assert.equal(series.get('m2')?.position, 2);
  assert.equal(series.get('m1')?.key, series.get('m2')?.key);

  assert.equal(series.get('a1')?.name, 'Artbooks');
  assert.equal(series.get('a1')?.position, undefined);
  assert.equal(series.get('a1')?.key, series.get('a2')?.key);

  assert.equal(series.get('r1')?.position, 1);
  assert.equal(series.get('r2')?.position, 2);
  assert.equal(series.get('r1')?.key, series.get('r2')?.key);

  assert.equal(series.get('s1'), undefined);
});
