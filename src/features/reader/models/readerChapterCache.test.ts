import assert from 'node:assert/strict';
import test from 'node:test';

import type {ReaderBookPayload} from '@/features/library/models/types';
import {
  preloadChapterTextCache,
  toBudgetBytes,
  trimChapterCache,
  type CachedChapterEntry,
} from './readerChapterCache';
import {libraryGateway} from '@/services/library/libraryGateway';

test('retains only the configured text chapter window during a long reading session', () => {
  const chapters = createChapters(100);
  const cache = new Map<string, CachedChapterEntry>();

  for (let chapterIndex = 0; chapterIndex < chapters.length; chapterIndex += 1) {
    const chapter = chapters[chapterIndex];
    cache.set(chapter.id, createCachedChapterEntry(chapters, chapterIndex, 10));
    trimChapterCache({
      cache,
      chapters,
      currentChapterId: chapter.id,
      currentChapterIndex: chapterIndex,
      maxTextBytes: null,
      retainedAheadCount: 2,
      retainedBehindCount: 2,
    });

    assert.ok(cache.size <= 3);
  }

  assert.deepEqual([...cache.keys()], ['chapter-97', 'chapter-98', 'chapter-99']);
});

test('evicts the farthest non-active chapters until the text byte budget is met', () => {
  const chapters = createChapters(7);
  const cache = new Map(chapters.map((_chapter, chapterIndex) => [
    `chapter-${chapterIndex}`,
    createCachedChapterEntry(chapters, chapterIndex, 10),
  ]));

  trimChapterCache({
    cache,
    chapters,
    currentChapterId: 'chapter-3',
    currentChapterIndex: 3,
    maxTextBytes: 30,
    retainedAheadCount: -1,
    retainedBehindCount: -1,
  });

  assert.deepEqual([...cache.keys()], ['chapter-2', 'chapter-3', 'chapter-4']);
  assert.equal(sumTextBytes(cache), 30);
});

test('converts configured reader cache limits to deterministic byte budgets', () => {
  assert.equal(toBudgetBytes(20), 20 * 1024 * 1024);
  assert.equal(toBudgetBytes(-1), null);
});

test('forwards chapter preload cancellation and releases in-flight chapter ids', async () => {
  const chapters = createChapters(2);
  const cache = new Map<string, CachedChapterEntry>([
    ['chapter-0', createCachedChapterEntry(chapters, 0, 10)],
  ]);
  const inflightBatchChapterIds = new Set<string>();
  const abortController = new AbortController();
  const originalGetReaderBookChapters = libraryGateway.getReaderBookChapters;
  let receivedSignal: AbortSignal | undefined;

  libraryGateway.getReaderBookChapters = async (_bookId, _input, options) => {
    receivedSignal = options?.signal;

    return new Promise((_resolve, reject) => {
      options?.signal?.addEventListener(
        'abort',
        () => reject(new DOMException('The chapter preload was aborted.', 'AbortError')),
        {once: true},
      );
    });
  };

  try {
    const preload = preloadChapterTextCache({
      bookId: 'book-1',
      cache,
      chapters,
      currentChapterId: 'chapter-0',
      currentChapterIndex: 0,
      generation: 1,
      inflightBatchChapterIds,
      maxTextBytes: null,
      onCacheChange: () => undefined,
      orderedIndexes: [1],
      retainedAheadCount: 1,
      retainedBehindCount: 0,
      signal: abortController.signal,
      staleGenerationRef: {current: 1},
    });

    await Promise.resolve();
    assert.equal(receivedSignal, abortController.signal);
    assert.deepEqual([...inflightBatchChapterIds], ['chapter-1']);

    abortController.abort();
    await assert.rejects(preload, {name: 'AbortError'});
    assert.equal(inflightBatchChapterIds.size, 0);
  } finally {
    libraryGateway.getReaderBookChapters = originalGetReaderBookChapters;
  }
});

function createChapters(chapterCount: number): ReaderBookPayload['chapters'] {
  return Array.from({length: chapterCount}, (_value, index) => ({
    id: `chapter-${index}`,
    order: index,
    title: `Chapter ${index}`,
  }));
}

function createCachedChapterEntry(
  chapters: ReaderBookPayload['chapters'],
  chapterIndex: number,
  textBytes: number,
): CachedChapterEntry {
  const chapter = chapters[chapterIndex];

  return {
    chapterId: chapter.id,
    chapterIndex,
    imageUrls: [],
    payload: {
      author: 'Reader',
      bookId: 'book-1',
      bookStylesheet: '',
      chapterParagraphs: [`Paragraph ${chapterIndex}`],
      chapters,
      contentRevision: 'revision-1',
      selectedChapterId: chapter.id,
      selectedChapterTitle: chapter.title,
      title: 'Book',
    },
    textBytes,
  };
}

function sumTextBytes(cache: Map<string, CachedChapterEntry>) {
  return [...cache.values()].reduce((total, entry) => total + entry.textBytes, 0);
}
