import assert from 'node:assert/strict';
import test from 'node:test';

import type {
  MangaReaderPayload,
  ReaderBookPayload,
} from '@/features/library/models/types';
import {
  clearReaderRoutePayloadCache,
  loadMangaReaderRoutePayload,
  loadTextReaderRoutePayload,
  prefetchMangaReaderRoutePayload,
  prefetchTextReaderRoutePayload,
} from './readerRoutePayloadCache';

test('deduplicates a prefetched text payload and reuses its selected chapter', async () => {
  clearReaderRoutePayloadCache();
  const request = createDeferredRequest<ReaderBookPayload>();
  let loadCount = 0;
  const load = () => {
    loadCount += 1;
    return request.promise;
  };

  const prefetch = prefetchTextReaderRoutePayload('book-1', null, load);
  const routeLoad = loadTextReaderRoutePayload('book-1', null, load);

  assert.equal(loadCount, 1);
  request.resolve(createTextPayload('chapter-1'));
  assert.equal((await prefetch).selectedChapterId, 'chapter-1');
  assert.equal((await routeLoad).selectedChapterId, 'chapter-1');

  const selectedChapter = await loadTextReaderRoutePayload(
    'book-1',
    'chapter-1',
    async () => {
      loadCount += 1;
      return createTextPayload('chapter-1');
    },
  );

  assert.equal(selectedChapter.selectedChapterId, 'chapter-1');
  assert.equal(loadCount, 1);
  clearReaderRoutePayloadCache();
});

test('isolates manga payloads by resolved reader layout', async () => {
  clearReaderRoutePayloadCache();
  let loadCount = 0;
  const singlePageKey = {
    bookId: 'book-1',
    doublePageIncludesCover: false,
    pageLayout: 'single' as const,
    pageTurnDirection: 'rightToLeft' as const,
    volumeId: 'volume-1',
  };

  await prefetchMangaReaderRoutePayload(singlePageKey, async () => {
    loadCount += 1;
    return createMangaPayload();
  });
  await loadMangaReaderRoutePayload(singlePageKey, async () => {
    loadCount += 1;
    return createMangaPayload();
  });
  await loadMangaReaderRoutePayload({
    ...singlePageKey,
    pageLayout: 'double',
  }, async () => {
    loadCount += 1;
    return createMangaPayload();
  });

  assert.equal(loadCount, 2);
  clearReaderRoutePayloadCache();
});

function createTextPayload(selectedChapterId: string): ReaderBookPayload {
  return {
    author: 'Reader',
    bookId: 'book-1',
    bookStylesheet: '',
    chapterParagraphs: ['Paragraph'],
    chapters: [{
      id: selectedChapterId,
      order: 0,
      title: 'Chapter 1',
    }],
    contentRevision: 'revision-1',
    selectedChapterId,
    selectedChapterTitle: 'Chapter 1',
    title: 'Book',
  };
}

function createMangaPayload(): MangaReaderPayload {
  return {
    author: 'Reader',
    bookId: 'book-1',
    contentRevision: 'revision-1',
    pages: [],
    readerKind: 'manga',
    selectedVolumeId: 'volume-1',
    selectedVolumeTitle: 'Volume 1',
    title: 'Book',
    volumes: [],
  };
}

function createDeferredRequest<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((resolvePromise) => {
    resolve = resolvePromise;
  });

  return {promise, resolve};
}
