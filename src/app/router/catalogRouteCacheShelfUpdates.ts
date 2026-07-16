import type {
  BookDetailPayload,
  HomeCatalogPayload,
  SettingsShelfCard,
  ShelfCatalogPayload,
  UpdateShelfRequest,
} from '@/features/library/models/types';
import {
  createRouteDataCacheRollback,
  deleteRouteDataCache,
  deleteRouteDataCacheWhere,
  updateRouteDataCache,
} from '@/services/library/routeDataCache';

import {catalogRouteCacheKeys} from './catalogRouteCache';
import {toShelfCatalogCacheKey} from './catalogRouteCacheInvalidation';

export function updateCachedShelf(
  shelfId: string,
  input: UpdateShelfRequest,
) {
  const cacheRollback = createRouteDataCacheRollback(
    (key) => isShelfUpdateCacheKey(key, shelfId),
  );

  updateRouteDataCache<HomeCatalogPayload>(
    catalogRouteCacheKeys.home,
    (current) => ({
      ...current,
      shelves: current.shelves.map((shelf) =>
        shelf.id === shelfId
          ? {...shelf, bookType: input.bookType, name: input.name}
          : shelf),
    }),
  );
  updateRouteDataCache<SettingsShelfCard[]>(
    catalogRouteCacheKeys.settingsShelves,
    (current) => current.map((shelf) =>
      shelf.id === shelfId
        ? {
            ...shelf,
            bookType: input.bookType,
            name: input.name,
            uploadsPath: input.uploadsPath,
            watchedPath: input.watchedPath,
          }
        : shelf),
  );
  updateRouteDataCache<ShelfCatalogPayload>(
    toShelfCatalogCacheKey(shelfId),
    (current) => ({
      ...current,
      shelf: {
        ...current.shelf,
        bookType: input.bookType,
        name: input.name,
        uploadsPath: input.uploadsPath,
        watchedPath: input.watchedPath,
      },
    }),
  );

  cacheRollback.seal();
  return cacheRollback.rollback;
}

export function deleteCachedShelf(shelfId: string) {
  const cacheRollback = createRouteDataCacheRollback(
    (key, data) => isShelfDeleteCacheEntry(key, data, shelfId),
  );

  updateRouteDataCache<HomeCatalogPayload>(
    catalogRouteCacheKeys.home,
    (current) => ({
      ...current,
      currentlyReading: current.currentlyReading?.shelfId === shelfId
        ? null
        : current.currentlyReading,
      recentlyAdded: current.recentlyAdded.filter((book) => book.shelfId !== shelfId),
      recentlyReading: current.recentlyReading.filter((book) => book.shelfId !== shelfId),
      shelves: current.shelves.filter((shelf) => shelf.id !== shelfId),
    }),
  );
  updateRouteDataCache<SettingsShelfCard[]>(
    catalogRouteCacheKeys.settingsShelves,
    (current) => current.filter((shelf) => shelf.id !== shelfId),
  );
  deleteRouteDataCache(catalogRouteCacheKeys.library);
  deleteRouteDataCache(catalogRouteCacheKeys.favorite);
  deleteRouteDataCacheWhere((key, data) => (
    key === toShelfCatalogCacheKey(shelfId)
    || key.startsWith(`covers:shelf:${shelfId}:`)
    || key.startsWith(`covers:collection:${shelfId}:`)
    || (key.startsWith('book:') && isBookDetailForShelf(data, shelfId))
  ));

  cacheRollback.seal();
  return cacheRollback.rollback;
}

function isShelfUpdateCacheKey(key: string, shelfId: string) {
  return (
    key === catalogRouteCacheKeys.home
    || key === catalogRouteCacheKeys.settingsShelves
    || key === toShelfCatalogCacheKey(shelfId)
  );
}

function isShelfDeleteCacheEntry(
  key: string,
  data: unknown | null,
  shelfId: string,
) {
  return (
    key === catalogRouteCacheKeys.home
    || key === catalogRouteCacheKeys.library
    || key === catalogRouteCacheKeys.favorite
    || key === catalogRouteCacheKeys.settingsShelves
    || key === toShelfCatalogCacheKey(shelfId)
    || key.startsWith(`covers:shelf:${shelfId}:`)
    || key.startsWith(`covers:collection:${shelfId}:`)
    || (key.startsWith('book:') && (data === null || isBookDetailForShelf(data, shelfId)))
  );
}

function isBookDetailForShelf(data: unknown | null, shelfId: string) {
  if (typeof data !== 'object' || data === null || !('book' in data)) {
    return false;
  }

  return (data as BookDetailPayload).book.shelfId === shelfId;
}
