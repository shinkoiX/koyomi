import type {PaginatedCatalogPayload} from '@/features/library/models/types';
import {loadRouteData} from '@/services/library/routeDataCache';

export const initialCatalogPageLimit = 30;
export const nextCatalogPageLimit = 60;

export const catalogRouteCacheKeys = {
  favorite: 'favorites',
  home: 'home',
  library: 'library',
  settingsShelves: 'settings:shelves',
} as const;

export const homeCatalogRouteCacheKey = catalogRouteCacheKeys.home;
export const libraryCatalogRouteCacheKey = catalogRouteCacheKeys.library;
export const favoriteCatalogRouteCacheKey = catalogRouteCacheKeys.favorite;
export const settingsShelvesRouteCacheKey = catalogRouteCacheKeys.settingsShelves;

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

export function loadPaginatedRouteCache<T>(
  cacheKey: string,
  loadPage: (offset: number, limit: number) => Promise<PaginatedCatalogPayload<T>>,
  options: {force?: boolean} = {},
) {
  return loadRouteData<PaginatedRouteCache<T>>(
    cacheKey,
    async () => {
      const page = await loadPage(0, initialCatalogPageLimit);

      return {
        items: page.items,
        page,
      };
    },
    options,
  );
}
