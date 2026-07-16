import assert from 'node:assert/strict';
import test from 'node:test';

import {
  favoriteCatalogRouteCacheKey,
  homeCatalogRouteCacheKey,
  invalidateCatalogRouteDataCache,
  libraryCatalogRouteCacheKey,
  settingsShelvesRouteCacheKey,
} from './catalogRouteCache';
import {
  clearRouteDataCache,
  readRouteDataCache,
  writeRouteDataCache,
} from './routeDataCache';

test('invalidates catalog projections without discarding warmed reader state', () => {
  clearRouteDataCache();
  const catalogKeys = [
    homeCatalogRouteCacheKey,
    libraryCatalogRouteCacheKey,
    favoriteCatalogRouteCacheKey,
    settingsShelvesRouteCacheKey,
    'book:book-1',
    'collection:shelf-1:first',
    'covers:shelf:shelf-1',
    'shelf:shelf-1:catalog',
  ];

  for (const key of catalogKeys) {
    writeRouteDataCache(key, key);
  }
  writeRouteDataCache('settings:reader-cache', 'reader settings');
  writeRouteDataCache('reading-progress:book-1', 'reading progress');

  invalidateCatalogRouteDataCache();

  for (const key of catalogKeys) {
    assert.equal(readRouteDataCache(key), null);
  }
  assert.equal(readRouteDataCache('settings:reader-cache'), 'reader settings');
  assert.equal(readRouteDataCache('reading-progress:book-1'), 'reading progress');
  clearRouteDataCache();
});
