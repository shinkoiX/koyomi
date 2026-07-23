import assert from 'node:assert/strict';
import test from 'node:test';

import type {
  BookDetailPayload,
  HomeCatalogPayload,
  SettingsShelfCard,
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
} from './catalogRouteCache';
import {
  deleteCachedShelf,
  updateCachedShelf,
} from './catalogRouteCacheShelfUpdates';

test.afterEach(() => {
  clearRouteDataCache();
});

test('updates shelf presentation caches and restores them on rollback', () => {
  seedShelfCaches();

  const rollback = updateCachedShelf('shelf-a', {
    bookType: 'Manga',
    name: 'Updated',
    uploadsPath: 'uploads/updated',
    watchedPath: 'watched/updated',
  });

  assert.equal(readHome().shelves[0]?.name, 'Updated');
  assert.equal(readSettings()[0]?.uploadsPath, 'uploads/updated');
  assert.equal(readShelf('shelf-a').shelf.bookType, 'Manga');

  rollback();

  assert.equal(readHome().shelves[0]?.name, 'Shelf A');
  assert.equal(readSettings()[0]?.uploadsPath, 'uploads/a');
  assert.equal(readShelf('shelf-a').shelf.bookType, 'NovelPublished');
});

test('deletes only the selected shelf caches and restores them on rollback', () => {
  seedShelfCaches();

  const rollback = deleteCachedShelf('shelf-a');

  assert.deepEqual(readHome().shelves.map((shelf) => shelf.id), ['shelf-b']);
  assert.deepEqual(readSettings().map((shelf) => shelf.id), ['shelf-b']);
  assert.equal(readRouteDataCache(getShelfCatalogRouteCacheKey('shelf-a')), null);
  assert.equal(readRouteDataCache('book:book-a'), null);
  assert.equal(readShelf('shelf-b').shelf.id, 'shelf-b');
  assert.equal(
    readRouteDataCache<BookDetailPayload>('book:book-b')?.book.id,
    'book-b',
  );

  rollback();

  assert.deepEqual(readHome().shelves.map((shelf) => shelf.id), ['shelf-a', 'shelf-b']);
  assert.deepEqual(readSettings().map((shelf) => shelf.id), ['shelf-a', 'shelf-b']);
  assert.equal(readShelf('shelf-a').shelf.id, 'shelf-a');
  assert.equal(
    readRouteDataCache<BookDetailPayload>('book:book-a')?.book.id,
    'book-a',
  );
});

function seedShelfCaches() {
  const shelfA = createShelfCatalog('shelf-a', 'Shelf A', 'book-a');
  const shelfB = createShelfCatalog('shelf-b', 'Shelf B', 'book-b');
  writeRouteDataCache<HomeCatalogPayload>(catalogRouteCacheKeys.home, {
    currentlyReading: null,
    recentlyAdded: [],
    recentlyReading: [],
    shelves: [toShelfCard(shelfA), toShelfCard(shelfB)],
  });
  writeRouteDataCache<SettingsShelfCard[]>(
    catalogRouteCacheKeys.settingsShelves,
    [toSettingsShelfCard(shelfA), toSettingsShelfCard(shelfB)],
  );
  writeRouteDataCache(catalogRouteCacheKeys.library, {items: ['library']});
  writeRouteDataCache(catalogRouteCacheKeys.favorite, {items: ['favorite']});
  writeRouteDataCache(getShelfCatalogRouteCacheKey('shelf-a'), shelfA);
  writeRouteDataCache(getShelfCatalogRouteCacheKey('shelf-b'), shelfB);
  writeRouteDataCache<BookDetailPayload>('book:book-a', {
    book: shelfA.books.items[0],
  });
  writeRouteDataCache<BookDetailPayload>('book:book-b', {
    book: shelfB.books.items[0],
  });
}

function createShelfCatalog(
  shelfId: string,
  name: string,
  bookId: string,
): ShelfCatalogPayload {
  return {
    books: {
      hasMore: false,
      items: [{
        author: 'Author',
        bookType: 'NovelPublished',
        cover: '',
        id: bookId,
        isCompleted: false,
        isFavorite: false,
        shelfId,
        title: bookId,
      }],
      limit: 30,
      offset: 0,
      totalCount: 1,
    },
    collections: [],
    shelf: {
      bookType: 'NovelPublished',
      createdAt: '',
      id: shelfId,
      name,
      updatedAt: '',
      uploadsPath: `uploads/${shelfId.at(-1)}`,
      watchedPath: `watched/${shelfId.at(-1)}`,
    },
    totalBookCount: 1,
  };
}

function toShelfCard(catalog: ShelfCatalogPayload) {
  return {
    bookType: catalog.shelf.bookType,
    count: catalog.totalBookCount,
    cover: '',
    covers: [],
    hasCoverRotation: false,
    id: catalog.shelf.id,
    name: catalog.shelf.name,
  };
}

function toSettingsShelfCard(catalog: ShelfCatalogPayload): SettingsShelfCard {
  return {
    ...toShelfCard(catalog),
    uploadsPath: catalog.shelf.uploadsPath,
    watchedPath: catalog.shelf.watchedPath,
  };
}

function readHome() {
  return readRouteDataCache<HomeCatalogPayload>(catalogRouteCacheKeys.home)!;
}

function readSettings() {
  return readRouteDataCache<SettingsShelfCard[]>(
    catalogRouteCacheKeys.settingsShelves,
  )!;
}

function readShelf(shelfId: string) {
  return readRouteDataCache<ShelfCatalogPayload>(
    getShelfCatalogRouteCacheKey(shelfId),
  )!;
}
