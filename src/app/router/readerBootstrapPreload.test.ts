import assert from 'node:assert/strict';
import test from 'node:test';

import {mangaReaderAppearanceSettingsDefaults} from '@/features/reader/config/mangaAppearanceSettings';
import {readerAppearanceSettingsDefaults} from '@/features/reader/config/appearanceSettings';
import {readerCacheSettingsDefaults} from '@/features/reader/config/cacheSettings';
import {
  clearReaderRoutePayloadCache,
  loadTextReaderRoutePayload,
} from '@/features/reader/models/readerRoutePayloadCache';
import {libraryGateway} from '@/services/library/libraryGateway';
import {clearRouteDataCache, readRouteDataCache} from '@/services/library/routeDataCache';

import {getBookDetailRouteCacheKey} from './catalogRouteCache';
import {
  clearReaderBootstrapPreloadCache,
  hydrateReaderBootstrapCaches,
  loadReaderBootstrap,
} from './readerBootstrapPreload';

test('hydrateReaderBootstrapCaches seeds book detail, progress, settings, and target chapter caches', async () => {
  clearRouteDataCache();
  clearReaderRoutePayloadCache();

  const payload = {
    appearance: {
      bookType: 'novel' as const,
      globalSettings: readerAppearanceSettingsDefaults,
      shelfSettings: null,
    },
    book: {
      author: 'Author',
      bookType: 'NovelPublished' as const,
      cover: '',
      id: 'vol-2',
      isCompleted: false,
      isFavorite: false,
      shelfId: 'shelf-1',
      title: 'Series Vol 2',
    },
    cacheSettings: readerCacheSettingsDefaults,
    changed: true,
    progress: {
      bookId: 'vol-2',
      bookProgress: 0.5,
      chapterId: 'ch-5',
      chapterProgress: 0.3,
      chapterTitle: 'Chapter 5',
      contentRevision: 'rev-2',
      paragraphIndex: 12,
      paragraphOffsetPx: 0,
      updatedAt: '2026-12-30T12:00:00.000Z',
    },
    reader: {
      author: 'Author',
      bookId: 'vol-2',
      bookStylesheet: '',
      chapterParagraphs: ['<p>Target chapter</p>'],
      chapters: [{id: 'ch-5', order: 5, title: 'Chapter 5'}],
      contentRevision: 'rev-2',
      selectedChapterId: 'ch-5',
      selectedChapterTitle: 'Chapter 5',
      title: 'Series Vol 2',
    },
    requestedBookId: 'vol-1',
    targetBookId: 'vol-2',
  };

  hydrateReaderBootstrapCaches(payload);

  const cachedBook = readRouteDataCache<{book: {id: string}}>(getBookDetailRouteCacheKey('vol-2'));
  assert.equal(cachedBook?.book.id, 'vol-2');

  const initialProgress = await libraryGateway.loadInitialReadingProgress('vol-2');
  assert.equal(initialProgress?.chapterId, 'ch-5');

  let fetchCalls = 0;
  const cachedChapter = await loadTextReaderRoutePayload('vol-2', 'ch-5', async () => {
    fetchCalls += 1;
    throw new Error('Should not refetch hydrated chapter');
  });
  assert.equal(fetchCalls, 0);
  assert.equal(cachedChapter.selectedChapterId, 'ch-5');

  // Verify manga cache hydration also works cleanly without throwing in Node.
  hydrateReaderBootstrapCaches({
    appearance: {
      bookType: 'manga',
      globalSettings: mangaReaderAppearanceSettingsDefaults,
      shelfSettings: null,
    },
    book: {
      author: 'Artist',
      bookType: 'Manga',
      cover: '',
      id: 'manga-2',
      isCompleted: false,
      isFavorite: false,
      shelfId: 'shelf-m',
      title: 'Manga 2',
    },
    cacheSettings: readerCacheSettingsDefaults,
    changed: false,
    progress: null,
    reader: {
      author: 'Artist',
      bookId: 'manga-2',
      contentRevision: 'rev-m2',
      pages: [],
      readerKind: 'manga',
      selectedVolumeId: 'file-2',
      selectedVolumeTitle: 'Vol 2',
      title: 'Manga 2',
      volumes: [],
    },
    requestedBookId: 'manga-2',
    resolvedMangaOptions: {
      doublePageIncludesCover: false,
      pageLayout: 'single',
      pageTurnDirection: 'rightToLeft',
    },
    targetBookId: 'manga-2',
  });
  assert.equal(
    readRouteDataCache<{book: {id: string}}>(getBookDetailRouteCacheKey('manga-2'))?.book.id,
    'manga-2',
  );
});

test('loadReaderBootstrap reuses recently resolved payload within TTL without refetching', async () => {
  clearRouteDataCache();
  clearReaderRoutePayloadCache();
  clearReaderBootstrapPreloadCache();

  const originalGetReaderBootstrap = libraryGateway.getReaderBootstrap;
  let calls = 0;

  libraryGateway.getReaderBootstrap = async (bookId) => {
    calls += 1;
    return {
      appearance: {
        bookType: 'novel',
        globalSettings: readerAppearanceSettingsDefaults,
        shelfSettings: null,
      },
      book: {
        author: 'Author',
        bookType: 'NovelPublished',
        cover: '',
        id: bookId,
        isCompleted: false,
        isFavorite: false,
        shelfId: 'shelf-1',
        title: 'Book',
      },
      cacheSettings: readerCacheSettingsDefaults,
      changed: false,
      progress: null,
      reader: {
        author: 'Author',
        bookId,
        bookStylesheet: '',
        chapterParagraphs: ['<p>Hello</p>'],
        chapters: [{id: 'ch-1', order: 1, title: 'Ch 1'}],
        contentRevision: 'rev-1',
        selectedChapterId: 'ch-1',
        selectedChapterTitle: 'Ch 1',
        title: 'Book',
      },
      requestedBookId: bookId,
      targetBookId: bookId,
    };
  };

  try {
    const first = await loadReaderBootstrap('book-ttl', {resolveSeries: true});
    const second = await loadReaderBootstrap('book-ttl', {resolveSeries: true});
    assert.equal(first.targetBookId, 'book-ttl');
    assert.equal(second.targetBookId, 'book-ttl');
    assert.equal(calls, 1);
  } finally {
    libraryGateway.getReaderBootstrap = originalGetReaderBootstrap;
    clearReaderBootstrapPreloadCache();
  }
});
