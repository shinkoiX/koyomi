import assert from 'node:assert/strict';
import test from 'node:test';

import type {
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
} from './catalogRouteCache';
import {
  createCatalogRoutePrefetchTasks,
} from './catalogRoutePrefetch';

test.afterEach(() => {
  clearRouteDataCache();
});

test('prefetches high-priority routes, covers, and shelf first pages in order', async () => {
  const calls: string[] = [];
  const warmedUrls: string[][] = [];
  writeRouteDataCache<HomeCatalogPayload>(catalogRouteCacheKeys.home, {
    currentlyReading: null,
    recentlyAdded: [],
    recentlyReading: [],
    shelves: [
      createShelfCard('shelf-b'),
      createShelfCard('shelf-a'),
    ],
  });
  const libraryItems: LibraryCatalogItem[] = [
    {
      collection: {
        bookCount: 2,
        cover: '/collection-fallback',
        covers: ['/collection-1', '/collection-2'],
        id: 'collection',
        name: 'Collection',
        shelfId: 'shelf',
        sourceType: 'upload',
      },
      type: 'collection',
    },
    {book: createBook('library'), type: 'book'},
  ];
  const tasks = createCatalogRoutePrefetchTasks({
    gateway: {
      getFavoriteCatalogPage: async (options) => {
        calls.push(`favorite:${options.offset}:${options.limit}`);
        return createPage([createBook('favorite')]);
      },
      getLibraryCatalogPage: async (options) => {
        calls.push(`library:${options.offset}:${options.limit}`);
        return createPage(libraryItems);
      },
      getSettingsShelfCards: async () => {
        calls.push('settings');
        return [];
      },
      getShelfCatalogPage: async (shelfId, options) => {
        calls.push(`shelf:${shelfId}:${options.offset}:${options.limit}`);
        return createShelfCatalog(shelfId);
      },
    },
    warmImages: (urls) => warmedUrls.push(urls),
  });

  assert.deepEqual(tasks.map(({id}) => id), [
    'library',
    'favorites',
    'settings:shelves',
    'catalog-covers',
    'shelf:shelf-b:catalog',
    'shelf:shelf-a:catalog',
  ]);

  for (const task of tasks) {
    await task.run();
  }

  assert.deepEqual(calls, [
    'library:0:30',
    'favorite:0:30',
    'settings',
    'shelf:shelf-b:0:30',
    'shelf:shelf-a:0:30',
  ]);
  assert.deepEqual(warmedUrls, [[
    '/collection-1',
    '/collection-2',
    '/library-thumbnail',
    '/favorite-thumbnail',
  ]]);
  assert.equal(
    readRouteDataCache<ShelfCatalogPayload>(
      getShelfCatalogRouteCacheKey('shelf-b'),
    )?.shelf.id,
    'shelf-b',
  );

  for (const task of createCatalogRoutePrefetchTasks({
    gateway: {
      getFavoriteCatalogPage: async () => createPage([]),
      getLibraryCatalogPage: async () => createPage([]),
      getSettingsShelfCards: async () => [],
      getShelfCatalogPage: async (shelfId) => {
        calls.push(`reloaded:${shelfId}`);
        return createShelfCatalog(shelfId);
      },
    },
    warmImages: () => undefined,
  }).filter((task) => task.id.startsWith('shelf:'))) {
    await task.run();
  }

  assert.equal(calls.some((call) => call.startsWith('reloaded:')), false);
});

test('limits background shelf prefetching to the first ten home shelves', () => {
  writeRouteDataCache<HomeCatalogPayload>(catalogRouteCacheKeys.home, {
    currentlyReading: null,
    recentlyAdded: [],
    recentlyReading: [],
    shelves: Array.from({length: 12}, (_, index) => (
      createShelfCard(`shelf-${index + 1}`)
    )),
  });

  const shelfTaskIds = createCatalogRoutePrefetchTasks({
    gateway: {
      getFavoriteCatalogPage: async () => createPage([]),
      getLibraryCatalogPage: async () => createPage([]),
      getSettingsShelfCards: async () => [],
      getShelfCatalogPage: async (shelfId) => createShelfCatalog(shelfId),
    },
    warmImages: () => undefined,
  })
    .map(({id}) => id)
    .filter((id) => id.startsWith('shelf:'));

  assert.deepEqual(
    shelfTaskIds,
    Array.from({length: 10}, (_, index) => (
      getShelfCatalogRouteCacheKey(`shelf-${index + 1}`)
    )),
  );
});

function createBook(id: string): LibraryBook {
  return {
    author: 'Author',
    bookType: 'NovelPublished',
    cover: `/${id}`,
    coverThumbnail: `/${id}-thumbnail`,
    id,
    isCompleted: false,
    isFavorite: false,
    shelfId: 'shelf',
    title: id,
  };
}

function createPage<T>(items: T[]) {
  return {
    hasMore: false,
    items,
    limit: 30,
    offset: 0,
    totalCount: items.length,
  };
}

function createShelfCard(id: string) {
  return {
    bookType: 'NovelPublished' as const,
    count: 1,
    cover: '',
    covers: [],
    hasCoverRotation: false,
    id,
    name: id,
  };
}

function createShelfCatalog(shelfId: string): ShelfCatalogPayload {
  return {
    books: createPage([createBook(`${shelfId}-book`)]),
    collections: [],
    shelf: {
      bookType: 'NovelPublished',
      createdAt: '',
      id: shelfId,
      name: shelfId,
      updatedAt: '',
      uploadsPath: '',
      watchedPath: '',
    },
    totalBookCount: 1,
  };
}
