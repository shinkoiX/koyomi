import assert from 'node:assert/strict';
import test from 'node:test';

import {
  resolveReaderTocState,
  toInBookVolumeItems,
  toSeriesVolumeItems,
} from './readerTocSections';

const chapters = [
  {id: 'ch-1', title: 'Chapter 1', isActive: true},
  {id: 'ch-2', title: 'Chapter 2', isActive: false},
];

const volumes = [
  {id: 'vol-1', title: 'Vol. 1', isActive: true},
  {id: 'vol-2', title: 'Vol. 2', isActive: false},
];

test('prioritizes contents with tabs when both TOC and series volumes exist', () => {
  const state = resolveReaderTocState({chapters, hasExplicitToc: true, volumes});
  assert.equal(state.hasToc, true);
  assert.equal(state.hasVolumes, true);
  assert.equal(state.hasTabs, true);
  assert.equal(state.defaultTab, 'contents');
  assert.deepEqual(state.displayChapters, chapters);
});

test('shows contents directly without tabs when only TOC exists', () => {
  const state = resolveReaderTocState({chapters, hasExplicitToc: true, volumes: []});
  assert.equal(state.hasToc, true);
  assert.equal(state.hasVolumes, false);
  assert.equal(state.hasTabs, false);
  assert.equal(state.defaultTab, 'contents');
  assert.deepEqual(state.displayChapters, chapters);
});

test('shows series volumes directly without tabs when book has no TOC', () => {
  const state = resolveReaderTocState({chapters: [chapters[0]], hasExplicitToc: false, volumes});
  assert.equal(state.hasToc, false);
  assert.equal(state.hasVolumes, true);
  assert.equal(state.hasTabs, false);
  assert.equal(state.defaultTab, 'volumes');
  assert.deepEqual(state.displayChapters, []);
});

test('falls back to empty or single-chapter contents when neither TOC nor series volumes exist', () => {
  const empty = resolveReaderTocState({chapters: [], hasExplicitToc: false, volumes: []});
  assert.equal(empty.hasTabs, false);
  assert.equal(empty.defaultTab, 'contents');
  assert.deepEqual(empty.displayChapters, []);

  const single = resolveReaderTocState({chapters: [chapters[0]], hasExplicitToc: false, volumes: []});
  assert.equal(single.hasTabs, false);
  assert.equal(single.defaultTab, 'contents');
  assert.deepEqual(single.displayChapters, [chapters[0]]);
});

test('formats series and in-book volume lists with active volume state', () => {
  assert.deepEqual(toSeriesVolumeItems(undefined, 'a', (n) => `Vol. ${n}`), []);
  assert.deepEqual(toSeriesVolumeItems([{id: 'a', title: 'Only', coverThumbnail: ''}], 'a', (n) => `Vol. ${n}`), []);

  const mappedSeries = toSeriesVolumeItems(
    [
      {id: 'a', title: 'Series 1', coverThumbnail: '/a.webp', volume: {number: 1, subtitle: 'Dawn'}},
      {id: 'b', title: 'Series 2', coverThumbnail: '/b.webp', volume: {number: 2}},
    ],
    'b',
    (n) => `Vol. ${n}`,
  );
  assert.deepEqual(mappedSeries, [
    {id: 'a', title: 'Vol. 1', subtitle: 'Dawn', coverThumbnail: '/a.webp', isActive: false},
    {id: 'b', title: 'Vol. 2', coverThumbnail: '/b.webp', isActive: true},
  ]);

  const mappedInBook = toInBookVolumeItems(
    [
      {id: 'v1', title: 'Volume 1', order: 0, pageCount: 24, volume: {number: 1}},
      {id: 'v2', title: 'Volume 2', order: 1, pageCount: 1, volume: {number: 2}},
    ],
    'v1',
    (n) => `Vol. ${n}`,
    (count) => `${count} ${count === 1 ? 'page' : 'pages'}`,
  );
  assert.deepEqual(mappedInBook, [
    {id: 'v1', title: 'Vol. 1', detail: '24 pages', isActive: true},
    {id: 'v2', title: 'Vol. 2', detail: '1 page', isActive: false},
  ]);
});
