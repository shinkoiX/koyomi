import type {PaginatedCatalogPayload} from '@/features/library/models/types';
import {
  invalidateRouteDataCache,
  invalidateRouteDataCachePrefix,
} from '@/services/library/routeDataCache';

export const initialCatalogPageLimit = 30;
export const nextCatalogPageLimit = 60;
export const homeCatalogRouteCacheKey = 'home';
export const libraryCatalogRouteCacheKey = 'library';
export const favoriteCatalogRouteCacheKey = 'favorites';
export const settingsShelvesRouteCacheKey = 'settings:shelves';

export interface PaginatedRouteCache<T> {
  items: T[];
  page: PaginatedCatalogPayload<T>;
}

export function getShelfCatalogRouteCacheKey(shelfId: string) {
  return `shelf:${shelfId}:catalog`;
}

export function getBookDetailRouteCacheKey(bookId: string) {
  return `book:${bookId}`;
}

export function getBookChaptersRouteCacheKey(bookId: string) {
  return `book:${bookId}:chapters`;
}

export function invalidateCatalogRouteDataCache() {
  invalidateRouteDataCache(homeCatalogRouteCacheKey);
  invalidateRouteDataCache(libraryCatalogRouteCacheKey);
  invalidateRouteDataCache(favoriteCatalogRouteCacheKey);
  invalidateRouteDataCache(settingsShelvesRouteCacheKey);
  invalidateRouteDataCachePrefix('book:');
  invalidateRouteDataCachePrefix('collection:');
  invalidateRouteDataCachePrefix('covers:');
  invalidateRouteDataCachePrefix('shelf:');
}
