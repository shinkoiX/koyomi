import type {BookDetailPayload} from '@/features/library/models/types';
import {
  deleteRouteDataCache,
  deleteRouteDataCacheByPrefix,
  deleteRouteDataCacheWhere,
} from '@/services/library/routeDataCache';

import {
  catalogRouteCacheKeys,
  getShelfCatalogRouteCacheKey,
} from './catalogRouteCache';

export interface CatalogChangeEvent {
  shelfId: string;
}

export function parseCatalogChangeEvent(data: string): CatalogChangeEvent | null {
  try {
    const payload = JSON.parse(data) as unknown;

    if (
      typeof payload === 'object'
      && payload !== null
      && 'shelfId' in payload
      && typeof payload.shelfId === 'string'
      && payload.shelfId.trim()
    ) {
      return {shelfId: payload.shelfId.trim()};
    }
  } catch {
    return null;
  }

  return null;
}

export function invalidateCatalogAggregateRouteData() {
  deleteRouteDataCache(catalogRouteCacheKeys.home);
  deleteRouteDataCache(catalogRouteCacheKeys.library);
  deleteRouteDataCache(catalogRouteCacheKeys.favorite);
  deleteRouteDataCache(catalogRouteCacheKeys.settingsShelves);
}

export function invalidateShelfCatalogRouteData(shelfId: string) {
  invalidateCatalogAggregateRouteData();
  deleteRouteDataCache(getShelfCatalogRouteCacheKey(shelfId));
  invalidateShelfCollectionRouteData(shelfId);
  deleteRouteDataCacheByPrefix(`collage:shelf:${shelfId}:`);
  deleteRouteDataCacheByPrefix(`covers:collection:${shelfId}:`);
  deleteRouteDataCacheWhere((key, data) => (
    key.startsWith('book:')
    && (data === null || isBookDetailForShelf(data, shelfId))
  ));
}

export function invalidateShelfCollectionRouteData(shelfId: string) {
  deleteRouteDataCacheByPrefix(`collection:${shelfId}:`);
}

function isBookDetailForShelf(data: unknown | null, shelfId: string) {
  if (typeof data !== 'object' || data === null || !('book' in data)) {
    return false;
  }

  const book = (data as BookDetailPayload).book;
  return typeof book === 'object' && book !== null && book.shelfId === shelfId;
}
