import assert from 'node:assert/strict';
import test from 'node:test';

import {clearRouteDataCache} from './routeDataCache';
import {readerGateway} from './readerGateway';

test('forwards reader cancellation signals to every content request', async () => {
  const originalFetch = globalThis.fetch;
  const originalWindow = globalThis.window;
  const hadWindow = 'window' in globalThis;
  const receivedSignals: Array<AbortSignal | null | undefined> = [];
  const abortController = new AbortController();

  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {
      localStorage: createStorage(),
      sessionStorage: createStorage(),
    },
    writable: true,
  });
  globalThis.fetch = async (input, init) => {
    receivedSignals.push(init?.signal);
    return Response.json(createReaderResponse(String(input)));
  };

  try {
    await readerGateway.getMangaReaderBook('book-1', {signal: abortController.signal});
    await readerGateway.getReaderBook('book-1', {signal: abortController.signal});
    await readerGateway.getReaderBookChapters(
      'book-1',
      {chapterIds: ['chapter-1']},
      {signal: abortController.signal},
    );

    assert.deepEqual(receivedSignals, [
      abortController.signal,
      abortController.signal,
      abortController.signal,
    ]);
  } finally {
    globalThis.fetch = originalFetch;

    if (hadWindow) {
      Object.defineProperty(globalThis, 'window', {
        configurable: true,
        value: originalWindow,
        writable: true,
      });
    } else {
      Reflect.deleteProperty(globalThis, 'window');
    }
  }
});

test('reuses prefetched reading progress and publishes saved progress', async () => {
  const originalFetch = globalThis.fetch;
  const originalWindow = globalThis.window;
  const hadWindow = 'window' in globalThis;
  let fetchCount = 0;

  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {
      localStorage: createStorage(),
      sessionStorage: createStorage(),
    },
    writable: true,
  });
  clearRouteDataCache();
  globalThis.fetch = async (_input, init) => {
    fetchCount += 1;
    const chapterId = init?.method === 'PUT' ? 'chapter-2' : 'chapter-1';

    return Response.json(createReadingProgress(chapterId));
  };

  try {
    assert.equal((await readerGateway.getReadingProgress('book-1'))?.chapterId, 'chapter-1');
    assert.equal((await readerGateway.getReadingProgress('book-1'))?.chapterId, 'chapter-1');
    assert.equal(fetchCount, 1);

    assert.equal((await readerGateway.refreshReadingProgress('book-1'))?.chapterId, 'chapter-1');
    assert.equal(fetchCount, 2);

    await readerGateway.updateReadingProgress('book-1', {
      bookProgress: 40,
      chapterId: 'chapter-2',
      chapterProgress: 10,
      chapterTitle: 'Chapter 2',
      contentRevision: 'revision-1',
      paragraphIndex: 0,
      paragraphOffsetPx: 0,
    });

    assert.equal((await readerGateway.getReadingProgress('book-1'))?.chapterId, 'chapter-2');
    assert.equal(fetchCount, 3);
  } finally {
    clearRouteDataCache();
    globalThis.fetch = originalFetch;

    if (hadWindow) {
      Object.defineProperty(globalThis, 'window', {
        configurable: true,
        value: originalWindow,
        writable: true,
      });
    } else {
      Reflect.deleteProperty(globalThis, 'window');
    }
  }
});

function createStorage(): Storage {
  const values = new Map<string, string>();

  return {
    get length() {
      return values.size;
    },
    clear: () => values.clear(),
    getItem: (key) => values.get(key) ?? null,
    key: (index) => [...values.keys()][index] ?? null,
    removeItem: (key) => values.delete(key),
    setItem: (key, value) => values.set(key, value),
  };
}

function createReaderResponse(requestUrl: string) {
  if (requestUrl.includes('/manga/reader')) {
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

  if (requestUrl.endsWith('/reader/chapters')) {
    return {
      author: 'Reader',
      bookId: 'book-1',
      chapterContents: [],
      chapters: [],
      contentRevision: 'revision-1',
      title: 'Book',
    };
  }

  return {
    author: 'Reader',
    bookId: 'book-1',
    chapterParagraphs: [],
    chapters: [],
    contentRevision: 'revision-1',
    selectedChapterId: 'chapter-1',
    selectedChapterTitle: 'Chapter 1',
    title: 'Book',
  };
}

function createReadingProgress(chapterId: string) {
  return {
    bookId: 'book-1',
    bookProgress: 20,
    chapterId,
    chapterProgress: 30,
    chapterTitle: chapterId,
    contentRevision: 'revision-1',
    paragraphIndex: 0,
    paragraphOffsetPx: 0,
    updatedAt: '',
  };
}
