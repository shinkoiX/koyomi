import {warmImageUrls} from '@/components/shared/imageWarmCache';
import type {
  HomeCatalogPayload,
  LibraryBook,
  LibraryCatalogItem,
  SettingsShelfCard,
  ShelfCatalogPayload,
} from '@/features/library/models/types';
import {selectBookListCover} from '@/features/library/models/coverPresentation';
import {libraryGateway} from '@/services/library/libraryGateway';
import {
  prefetchRouteData,
  readRouteDataCache,
} from '@/services/library/routeDataCache';

import {
  catalogRouteCacheKeys,
  initialCatalogPageLimit,
  loadPaginatedRouteCache,
  type PaginatedRouteCache,
} from './catalogRouteCache';
import {toShelfCatalogCacheKey} from './catalogRouteCacheInvalidation';
import type {IdlePrefetchTask} from './idlePrefetchScheduler';

interface CatalogRoutePrefetchGateway {
  getFavoriteCatalogPage(
    options: {limit: number; offset: number},
  ): Promise<PaginatedRouteCache<LibraryBook>['page']>;
  getLibraryCatalogPage(
    options: {limit: number; offset: number},
  ): Promise<PaginatedRouteCache<LibraryCatalogItem>['page']>;
  getSettingsShelfCards(): Promise<SettingsShelfCard[]>;
  getShelfCatalogPage(
    shelfId: string,
    options: {limit: number; offset: number},
  ): Promise<ShelfCatalogPayload>;
}

export function createCatalogRoutePrefetchTasks({
  gateway = libraryGateway,
  warmImages = warmImageUrls,
}: {
  gateway?: CatalogRoutePrefetchGateway;
  warmImages?: (urls: string[]) => void;
} = {}): IdlePrefetchTask[] {
  const home = readRouteDataCache<HomeCatalogPayload>(
    catalogRouteCacheKeys.home,
  );

  return [
    {
      id: catalogRouteCacheKeys.library,
      run: async () => {
        await loadPaginatedRouteCache(
          catalogRouteCacheKeys.library,
          (offset, limit) => gateway.getLibraryCatalogPage({limit, offset}),
        );
      },
    },
    {
      id: catalogRouteCacheKeys.favorite,
      run: async () => {
        await loadPaginatedRouteCache(
          catalogRouteCacheKeys.favorite,
          (offset, limit) => gateway.getFavoriteCatalogPage({limit, offset}),
        );
      },
    },
    {
      id: catalogRouteCacheKeys.settingsShelves,
      run: async () => {
        await prefetchRouteData(
          catalogRouteCacheKeys.settingsShelves,
          () => gateway.getSettingsShelfCards(),
        );
      },
    },
    {
      id: 'catalog-covers',
      run: async () => {
        warmImages(selectPrefetchedCatalogCoverUrls());
      },
    },
    ...createShelfCatalogPrefetchTasks(
      home?.shelves.map((shelf) => shelf.id) ?? [],
      gateway,
    ),
  ];
}

function createShelfCatalogPrefetchTasks(
  shelfIds: string[],
  gateway: CatalogRoutePrefetchGateway,
): IdlePrefetchTask[] {
  return shelfIds.map((shelfId) => ({
    id: toShelfCatalogCacheKey(shelfId),
    run: async () => {
      await prefetchRouteData(
        toShelfCatalogCacheKey(shelfId),
        () => gateway.getShelfCatalogPage(shelfId, {
          limit: initialCatalogPageLimit,
          offset: 0,
        }),
      );
    },
  }));
}

export function selectPrefetchedCatalogCoverUrls() {
  const libraryPage = readRouteDataCache<PaginatedRouteCache<LibraryCatalogItem>>(
    catalogRouteCacheKeys.library,
  );
  const favoritePage = readRouteDataCache<PaginatedRouteCache<LibraryBook>>(
    catalogRouteCacheKeys.favorite,
  );
  const urls: string[] = [];

  for (const item of libraryPage?.items ?? []) {
    if (item.type === 'book') {
      addUniqueUrl(urls, selectBookListCover(item.book));
    } else {
      for (const cover of item.collection.covers.slice(0, 2)) {
        addUniqueUrl(urls, cover);
      }
    }

    if (urls.length >= 8) {
      break;
    }
  }

  for (const book of favoritePage?.items ?? []) {
    addUniqueUrl(urls, selectBookListCover(book));

    if (urls.length >= 12) {
      break;
    }
  }

  return urls;
}

function addUniqueUrl(urls: string[], value: string) {
  const normalizedValue = value.trim();

  if (normalizedValue && !urls.includes(normalizedValue)) {
    urls.push(normalizedValue);
  }
}
