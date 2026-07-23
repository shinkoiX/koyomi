import assert from 'node:assert/strict';
import test from 'node:test';

import type {BookDetailPayload} from '@/features/library/models/types';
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
  invalidateShelfCatalogRouteData,
  parseCatalogChangeEvent,
} from './catalogRouteCacheInvalidation';

test.afterEach(() => {
  clearRouteDataCache();
});

test('parses shelf-scoped catalog change events', () => {
  assert.deepEqual(parseCatalogChangeEvent('{"shelfId":" shelf-a "}'), {
    shelfId: 'shelf-a',
  });
  assert.equal(parseCatalogChangeEvent('{"shelfId":""}'), null);
  assert.equal(parseCatalogChangeEvent('not-json'), null);
});

test('invalidates aggregates and the affected shelf while preserving unrelated detail caches', () => {
  writeRouteDataCache(catalogRouteCacheKeys.home, 'home');
  writeRouteDataCache(catalogRouteCacheKeys.library, 'library');
  writeRouteDataCache(catalogRouteCacheKeys.favorite, 'favorites');
  writeRouteDataCache(catalogRouteCacheKeys.settingsShelves, 'settings');
  writeRouteDataCache(getShelfCatalogRouteCacheKey('shelf-a'), 'shelf-a');
  writeRouteDataCache(getShelfCatalogRouteCacheKey('shelf-b'), 'shelf-b');
  writeRouteDataCache('collage:shelf:shelf-a:0', ['a']);
  writeRouteDataCache('collage:shelf:shelf-b:0', ['b']);
  writeRouteDataCache<BookDetailPayload>('book:book-a', {
    book: createBook('book-a', 'shelf-a'),
  });
  writeRouteDataCache<BookDetailPayload>('book:book-b', {
    book: createBook('book-b', 'shelf-b'),
  });

  invalidateShelfCatalogRouteData('shelf-a');

  assert.equal(readRouteDataCache(catalogRouteCacheKeys.home), null);
  assert.equal(readRouteDataCache(catalogRouteCacheKeys.library), null);
  assert.equal(readRouteDataCache(catalogRouteCacheKeys.favorite), null);
  assert.equal(readRouteDataCache(catalogRouteCacheKeys.settingsShelves), null);
  assert.equal(readRouteDataCache(getShelfCatalogRouteCacheKey('shelf-a')), null);
  assert.equal(readRouteDataCache('collage:shelf:shelf-a:0'), null);
  assert.equal(readRouteDataCache('book:book-a'), null);
  assert.equal(
    readRouteDataCache(getShelfCatalogRouteCacheKey('shelf-b')),
    'shelf-b',
  );
  assert.deepEqual(readRouteDataCache('collage:shelf:shelf-b:0'), ['b']);
  assert.equal(
    readRouteDataCache<BookDetailPayload>('book:book-b')?.book.id,
    'book-b',
  );
});

function createBook(id: string, shelfId: string) {
  return {
    author: 'Author',
    bookType: 'NovelPublished' as const,
    cover: '',
    id,
    isCompleted: false,
    isFavorite: false,
    shelfId,
    title: id,
  };
}
