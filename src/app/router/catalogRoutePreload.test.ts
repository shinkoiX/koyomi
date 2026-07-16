import assert from 'node:assert/strict';
import test from 'node:test';

import type {
  HomeCatalogPayload,
  LibraryBook,
  PaginatedCatalogPayload,
  SettingsShelfCard,
  Shelf,
  ShelfCatalogPayload,
} from '@/features/library/models/types';
import {readerAppearanceSettingsDefaults} from '@/features/reader/config/appearanceSettings';
import {readerCacheSettingsDefaults} from '@/features/reader/config/cacheSettings';
import {clearReaderRoutePayloadCache} from '@/features/reader/models/readerRoutePayloadCache';
import {libraryGateway} from '@/services/library/libraryGateway';
import {
  clearRouteDataCache,
  prefetchRouteData,
} from '@/services/library/routeDataCache';
import {prefetchPrimaryCatalogRoutes} from './catalogRoutePreload';

test('deduplicates concurrent primary route warmups and caps startup shelf requests', async () => {
  const originals = {
    getBookChapters: libraryGateway.getBookChapters,
    getBookDetail: libraryGateway.getBookDetail,
    getFavoriteCatalogPage: libraryGateway.getFavoriteCatalogPage,
    getHomeCatalog: libraryGateway.getHomeCatalog,
    getLibraryCatalogPage: libraryGateway.getLibraryCatalogPage,
    getReaderAppearanceSettings: libraryGateway.getReaderAppearanceSettings,
    getReaderBook: libraryGateway.getReaderBook,
    getReaderCacheSettings: libraryGateway.getReaderCacheSettings,
    getReadingProgress: libraryGateway.getReadingProgress,
    getSettingsShelfCards: libraryGateway.getSettingsShelfCards,
    getShelfReaderAppearanceSettings: libraryGateway.getShelfReaderAppearanceSettings,
    getShelfCatalogPage: libraryGateway.getShelfCatalogPage,
  };
  const calls = {
    bookChapters: 0,
    bookDetail: 0,
    favorites: 0,
    home: 0,
    library: 0,
    readerAppearance: 0,
    readerBooks: 0,
    readerCache: 0,
    readingProgress: 0,
    settings: 0,
    shelfReaderAppearance: 0,
    shelves: new Map<string, number>(),
  };
  const shelves = Array.from({length: 12}, (_value, index) => createSettingsShelf(`shelf-${index}`));
  const currentBook = createBook('book-1');

  clearRouteDataCache();
  clearReaderRoutePayloadCache();
  libraryGateway.getHomeCatalog = async () => {
    calls.home += 1;
    return {
      currentlyReading: {
        ...currentBook,
        chapter: 'Chapter 1',
        isCompleted: false,
        lastRead: 'Today',
        lastReadChapterId: 'chapter-1',
        lastReadParagraphIndex: 0,
        lastReadParagraphOffsetPx: 0,
        progress: 20,
      },
      recentlyAdded: [],
      recentlyReading: [],
      shelves,
    } satisfies HomeCatalogPayload;
  };
  libraryGateway.getLibraryCatalogPage = async () => {
    calls.library += 1;
    return createPage([]);
  };
  libraryGateway.getFavoriteCatalogPage = async () => {
    calls.favorites += 1;
    return createPage([]);
  };
  libraryGateway.getSettingsShelfCards = async () => {
    calls.settings += 1;
    return shelves;
  };
  libraryGateway.getShelfCatalogPage = async (shelfId) => {
    calls.shelves.set(shelfId, (calls.shelves.get(shelfId) ?? 0) + 1);
    return createShelfCatalog(shelfId);
  };
  libraryGateway.getBookDetail = async () => {
    calls.bookDetail += 1;
    return {book: currentBook};
  };
  libraryGateway.getBookChapters = async () => {
    calls.bookChapters += 1;
    return {bookId: currentBook.id, chapters: []};
  };
  libraryGateway.getReaderCacheSettings = () => prefetchRouteData(
    'test:reader-cache',
    async () => {
      calls.readerCache += 1;
      return readerCacheSettingsDefaults;
    },
  );
  libraryGateway.getReadingProgress = () => prefetchRouteData(
    'test:reading-progress',
    async () => {
      calls.readingProgress += 1;
      return {
        bookId: currentBook.id,
        bookProgress: 20,
        chapterId: 'chapter-1',
        chapterProgress: 30,
        chapterTitle: 'Chapter 1',
        contentRevision: 'revision-1',
        paragraphIndex: 0,
        paragraphOffsetPx: 0,
        updatedAt: '',
      };
    },
  );
  libraryGateway.getReaderAppearanceSettings = () => prefetchRouteData(
    'test:reader-appearance',
    async () => {
      calls.readerAppearance += 1;
      return readerAppearanceSettingsDefaults;
    },
  );
  libraryGateway.getShelfReaderAppearanceSettings = () => prefetchRouteData(
    'test:shelf-reader-appearance',
    async () => {
      calls.shelfReaderAppearance += 1;
      return null;
    },
  );
  libraryGateway.getReaderBook = async (_bookId, options) => {
    calls.readerBooks += 1;
    const selectedChapterId = options?.chapterId ?? 'chapter-default';

    return {
      author: 'Reader',
      bookId: currentBook.id,
      chapterParagraphs: [],
      chapters: [{
        id: selectedChapterId,
        order: 0,
        title: selectedChapterId,
      }],
      contentRevision: 'revision-1',
      selectedChapterId,
      selectedChapterTitle: selectedChapterId,
      title: currentBook.title,
    };
  };

  try {
    await Promise.all([
      prefetchPrimaryCatalogRoutes(),
      prefetchPrimaryCatalogRoutes(),
    ]);

    assert.deepEqual({
      ...calls,
      shelves: [...calls.shelves.entries()],
    }, {
      bookChapters: 1,
      bookDetail: 1,
      favorites: 1,
      home: 1,
      library: 1,
      readerAppearance: 1,
      readerBooks: 2,
      readerCache: 1,
      readingProgress: 1,
      settings: 1,
      shelfReaderAppearance: 1,
      shelves: Array.from({length: 10}, (_value, index) => [`shelf-${index}`, 1]),
    });
  } finally {
    Object.assign(libraryGateway, originals);
    clearRouteDataCache();
    clearReaderRoutePayloadCache();
  }
});

function createSettingsShelf(id: string): SettingsShelfCard {
  return {
    bookType: 'NovelPublished',
    count: 0,
    cover: '',
    covers: [],
    id,
    name: id,
    uploadsPath: '',
    watchedPath: '',
  };
}

function createBook(id: string): LibraryBook {
  return {
    author: 'Reader',
    bookType: 'NovelPublished',
    cover: '',
    id,
    isCompleted: false,
    isFavorite: false,
    shelfId: 'shelf-1',
    title: id,
  };
}

function createPage<T>(items: T[]): PaginatedCatalogPayload<T> {
  return {
    hasMore: false,
    items,
    limit: 30,
    offset: 0,
    totalCount: items.length,
  };
}

function createShelfCatalog(shelfId: string): ShelfCatalogPayload {
  return {
    books: createPage([]),
    collections: [],
    shelf: {
      bookType: 'NovelPublished',
      createdAt: '',
      id: shelfId,
      name: shelfId,
      updatedAt: '',
      uploadsPath: '',
      watchedPath: '',
    } satisfies Shelf,
    totalBookCount: 0,
  };
}
