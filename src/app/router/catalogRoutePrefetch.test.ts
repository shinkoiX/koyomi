import assert from 'node:assert/strict';
import test from 'node:test';

import type {
  LibraryBook,
  LibraryCatalogItem,
} from '@/features/library/models/types';
import {clearRouteDataCache} from '@/services/library/routeDataCache';

import {createCatalogRoutePrefetchTasks} from './catalogRoutePrefetch';

test.afterEach(() => {
  clearRouteDataCache();
});

test('prefetches route data before warming a bounded cover set', async () => {
  const calls: string[] = [];
  const warmedUrls: string[][] = [];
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
    },
    warmImages: (urls) => warmedUrls.push(urls),
  });

  assert.deepEqual(tasks.map(({id}) => id), [
    'library',
    'favorites',
    'settings:shelves',
    'catalog-covers',
  ]);

  for (const task of tasks) {
    await task.run();
  }

  assert.deepEqual(calls, [
    'library:0:30',
    'favorite:0:30',
    'settings',
  ]);
  assert.deepEqual(warmedUrls, [[
    '/collection-1',
    '/collection-2',
    '/library-thumbnail',
    '/favorite-thumbnail',
  ]]);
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
