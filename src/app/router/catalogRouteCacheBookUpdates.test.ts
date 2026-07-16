import assert from 'node:assert/strict';
import test from 'node:test';

import type {
  BookDetailPayload,
  HomeCatalogPayload,
  LibraryBook,
  LibraryCatalogItem,
  ShelfCatalogPayload,
} from '@/features/library/models/types';
import {
  clearRouteDataCache,
  readRouteDataCache,
  writeRouteDataCache,
} from '@/services/library/routeDataCache';

import {
  catalogRouteCacheKeys,
  getShelfCatalogRouteCacheKey,
  type PaginatedRouteCache,
} from './catalogRouteCache';
import {
  updateCachedBookCompletion,
  updateCachedBookFavorite,
} from './catalogRouteCacheBookUpdates';
import {invalidateShelfCatalogRouteData} from './catalogRouteCacheInvalidation';

test.afterEach(() => {
  clearRouteDataCache();
});

test('optimistically updates favorite caches and restores them on rollback', () => {
  const book = seedBookCaches();

  const update = updateCachedBookFavorite(book.id, true);

  assert.equal(readBookDetail(book.id).isFavorite, true);
  assert.equal(readShelfBook(book.shelfId).isFavorite, true);
  assert.equal(readLibraryBook().isFavorite, true);
  assert.deepEqual(readFavoriteCache().items.map((entry) => entry.id), [book.id]);
  assert.equal(readFavoriteCache().page.totalCount, 1);

  update.rollback();

  assert.equal(readBookDetail(book.id).isFavorite, false);
  assert.equal(readShelfBook(book.shelfId).isFavorite, false);
  assert.equal(readLibraryBook().isFavorite, false);
  assert.deepEqual(readFavoriteCache().items, []);
  assert.equal(readFavoriteCache().page.totalCount, 0);
});

test('optimistically updates completion across route caches and restores it on rollback', () => {
  const book = seedBookCaches();

  const update = updateCachedBookCompletion(book.id, true);

  assert.equal(readBookDetail(book.id).isCompleted, true);
  assert.equal(readShelfBook(book.shelfId).isCompleted, true);
  assert.equal(readLibraryBook().isCompleted, true);
  const home = readRouteDataCache<HomeCatalogPayload>(catalogRouteCacheKeys.home);
  assert.equal(home?.currentlyReading?.isCompleted, true);
  assert.equal(home?.recentlyReading[0]?.isCompleted, true);

  update.rollback();

  assert.equal(readBookDetail(book.id).isCompleted, false);
  assert.equal(readShelfBook(book.shelfId).isCompleted, false);
  assert.equal(readLibraryBook().isCompleted, false);
  assert.equal(
    readRouteDataCache<HomeCatalogPayload>(catalogRouteCacheKeys.home)
      ?.currentlyReading?.isCompleted,
    false,
  );
});

test('keeps SSE invalidation authoritative when an optimistic mutation later fails', () => {
  const book = seedBookCaches();
  const update = updateCachedBookCompletion(book.id, true);

  invalidateShelfCatalogRouteData(book.shelfId);

  assert.equal(update.rollback(), false);
  assert.equal(readRouteDataCache(`book:${book.id}`), null);
  assert.equal(
    readRouteDataCache(getShelfCatalogRouteCacheKey(book.shelfId)),
    null,
  );
  assert.equal(readRouteDataCache(catalogRouteCacheKeys.home), null);
});

function seedBookCaches() {
  const book = createBook('book-a', 'shelf-a');
  const libraryItems: LibraryCatalogItem[] = [{book, type: 'book'}];
  writeRouteDataCache<BookDetailPayload>(`book:${book.id}`, {book});
  writeRouteDataCache(
    getShelfCatalogRouteCacheKey(book.shelfId),
    createShelfCatalog(book),
  );
  writeRouteDataCache<PaginatedRouteCache<LibraryCatalogItem>>(
    catalogRouteCacheKeys.library,
    createPaginatedCache(libraryItems),
  );
  writeRouteDataCache<PaginatedRouteCache<LibraryBook>>(
    catalogRouteCacheKeys.favorite,
    createPaginatedCache([]),
  );
  writeRouteDataCache<HomeCatalogPayload>(catalogRouteCacheKeys.home, {
    currentlyReading: {
      ...book,
      chapter: 'Chapter 1',
      lastRead: 'Now',
      lastReadChapterId: 'chapter-1',
      lastReadParagraphIndex: 0,
      lastReadParagraphOffsetPx: 0,
      progress: 20,
    },
    recentlyAdded: [{...book, added: 'Now'}],
    recentlyReading: [{
      ...book,
      chapter: 'Chapter 1',
      lastRead: 'Now',
      lastReadChapterId: 'chapter-1',
      lastReadParagraphIndex: 0,
      lastReadParagraphOffsetPx: 0,
      progress: 20,
    }],
    shelves: [],
  });
  return book;
}

function createBook(id: string, shelfId: string): LibraryBook {
  return {
    author: 'Author',
    bookType: 'NovelPublished',
    cover: '',
    id,
    isCompleted: false,
    isFavorite: false,
    shelfId,
    title: id,
  };
}

function createPaginatedCache<T>(items: T[]): PaginatedRouteCache<T> {
  return {
    items,
    page: {
      hasMore: false,
      items,
      limit: 30,
      offset: 0,
      totalCount: items.length,
    },
  };
}

function createShelfCatalog(book: LibraryBook): ShelfCatalogPayload {
  return {
    books: {
      hasMore: false,
      items: [book],
      limit: 30,
      offset: 0,
      totalCount: 1,
    },
    collections: [],
    shelf: {
      bookType: book.bookType,
      createdAt: '',
      id: book.shelfId,
      name: 'Shelf',
      updatedAt: '',
      uploadsPath: '',
      watchedPath: '',
    },
    totalBookCount: 1,
  };
}

function readBookDetail(bookId: string) {
  return readRouteDataCache<BookDetailPayload>(`book:${bookId}`)!.book;
}

function readShelfBook(shelfId: string) {
  return readRouteDataCache<ShelfCatalogPayload>(
    getShelfCatalogRouteCacheKey(shelfId),
  )!.books.items[0];
}

function readLibraryBook() {
  const item = readRouteDataCache<PaginatedRouteCache<LibraryCatalogItem>>(
    catalogRouteCacheKeys.library,
  )!.items[0];

  assert.equal(item.type, 'book');
  return item.book;
}

function readFavoriteCache() {
  return readRouteDataCache<PaginatedRouteCache<LibraryBook>>(
    catalogRouteCacheKeys.favorite,
  )!;
}
