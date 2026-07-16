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
  getShelfCatalogRouteCacheKey,
  initialCatalogPageLimit,
  loadPaginatedRouteCache,
  type PaginatedRouteCache,
} from './catalogRouteCache';
import type {IdlePrefetchTask} from './idlePrefetchScheduler';

const maximumPrefetchedShelfCount = 10;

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
        await prefetchLibraryCatalogRouteData(gateway);
      },
    },
    {
      id: catalogRouteCacheKeys.favorite,
      run: async () => {
        await prefetchFavoriteCatalogRouteData(gateway);
      },
    },
    {
      id: catalogRouteCacheKeys.settingsShelves,
      run: async () => {
        await prefetchSettingsShelvesRouteData(gateway);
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

export function warmLibraryCatalogRouteData() {
  void prefetchLibraryCatalogRouteData(libraryGateway).catch(() => undefined);
}

export function warmFavoriteCatalogRouteData() {
  void prefetchFavoriteCatalogRouteData(libraryGateway).catch(() => undefined);
}

export function warmSettingsShelvesRouteData() {
  void prefetchSettingsShelvesRouteData(libraryGateway).catch(() => undefined);
}

function prefetchLibraryCatalogRouteData(gateway: CatalogRoutePrefetchGateway) {
  return loadPaginatedRouteCache(
    catalogRouteCacheKeys.library,
    (offset, limit) => gateway.getLibraryCatalogPage({limit, offset}),
  );
}

function prefetchFavoriteCatalogRouteData(gateway: CatalogRoutePrefetchGateway) {
  return loadPaginatedRouteCache(
    catalogRouteCacheKeys.favorite,
    (offset, limit) => gateway.getFavoriteCatalogPage({limit, offset}),
  );
}

function prefetchSettingsShelvesRouteData(gateway: CatalogRoutePrefetchGateway) {
  return prefetchRouteData(
    catalogRouteCacheKeys.settingsShelves,
    () => gateway.getSettingsShelfCards(),
  );
}

function createShelfCatalogPrefetchTasks(
  shelfIds: string[],
  gateway: CatalogRoutePrefetchGateway,
): IdlePrefetchTask[] {
  return shelfIds.slice(0, maximumPrefetchedShelfCount).map((shelfId) => ({
    id: getShelfCatalogRouteCacheKey(shelfId),
    run: async () => {
      await prefetchRouteData(
        getShelfCatalogRouteCacheKey(shelfId),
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
