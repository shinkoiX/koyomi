import {useCallback, useEffect, useRef, useState} from 'react';

import {startHomeCatalogRequestPerformance} from '@/app/performance/appPerformance';
import type {
  HomeCatalogPayload,
  LibraryBook,
  LibraryCatalogItem,
  PaginatedCatalogPayload,
  SettingsShelfCard,
  ShelfCatalogPayload,
} from '@/features/library/models/types';
import {useCachedRouteData} from '@/hooks/useCachedRouteData';
import {messages} from '@/i18n';
import {libraryGateway} from '@/services/library/libraryGateway';
import {
  loadRouteData,
  readRouteDataCacheEntry,
  revalidateRouteData,
  writeRouteDataCache,
} from '@/services/library/routeDataCache';

import {
  favoriteCatalogRouteCacheKey,
  getBookDetailRouteCacheKey,
  getShelfCatalogRouteCacheKey,
  homeCatalogRouteCacheKey,
  initialCatalogPageLimit,
  libraryCatalogRouteCacheKey,
  nextCatalogPageLimit,
  settingsShelvesRouteCacheKey,
  type PaginatedRouteCache,
} from './catalogRouteCache';

export {homeCatalogRouteCacheKey};

export function useHomeCatalogRouteData(refreshVersion: number) {
  const loadHomeCatalog = useCallback(async () => {
    const performanceSpan = startHomeCatalogRequestPerformance();

    try {
      return await libraryGateway.getHomeCatalog();
    } finally {
      performanceSpan.complete();
    }
  }, []);

  return useCachedRouteData<HomeCatalogPayload>({
    cacheKey: homeCatalogRouteCacheKey,
    getErrorMessage,
    load: loadHomeCatalog,
    refreshVersion,
  });
}

export function useSettingsShelvesRouteData(refreshVersion: number) {
  const loadSettingsShelves = useCallback(
    () => libraryGateway.getSettingsShelfCards(),
    [],
  );

  return useCachedRouteData<SettingsShelfCard[]>({
    cacheKey: settingsShelvesRouteCacheKey,
    getErrorMessage,
    load: loadSettingsShelves,
    refreshVersion,
  });
}

export function useShelfCatalogRouteData(
  shelfId: string,
  refreshVersion: number,
) {
  const cacheKey = getShelfCatalogRouteCacheKey(shelfId);
  const loadShelfCatalog = useCallback(
    () => libraryGateway.getShelfCatalogPage(
      shelfId,
      {limit: initialCatalogPageLimit, offset: 0},
    ),
    [shelfId],
  );
  const routeData = useCachedRouteData<ShelfCatalogPayload>({
    cacheKey,
    getErrorMessage,
    load: loadShelfCatalog,
    refreshVersion,
  });
  const [books, setBooks] = useState<LibraryBook[]>([]);
  const [page, setPage] =
    useState<PaginatedCatalogPayload<LibraryBook> | null>(null);
  const [isLoadingMore, setIsLoadingMore] = useState(false);

  useEffect(() => {
    setBooks(routeData.data?.books.items ?? []);
    setPage(routeData.data?.books ?? null);
  }, [routeData.data]);

  const loadMore = useCallback(async () => {
    if (!page?.hasMore || isLoadingMore) {
      return;
    }

    setIsLoadingMore(true);

    try {
      const nextPage = await libraryGateway.getShelfCatalogPage(shelfId, {
        limit: nextCatalogPageLimit,
        offset: page.offset + page.items.length,
      });
      const nextBooks = [...books, ...nextPage.books.items];

      setBooks(nextBooks);
      setPage(nextPage.books);

      if (routeData.data) {
        writeRouteDataCache(cacheKey, {
          ...routeData.data,
          books: {
            ...nextPage.books,
            items: nextBooks,
          },
        });
      }
    } finally {
      setIsLoadingMore(false);
    }
  }, [books, cacheKey, isLoadingMore, page, routeData.data, shelfId]);

  return {
    ...routeData,
    books,
    hasMoreBooks: page?.hasMore ?? false,
    isLoadingMore,
    loadMore,
  };
}

export function useLibraryCatalogRouteData(refreshVersion: number) {
  const loadLibraryPage = useCallback(
    (offset, limit) => libraryGateway.getLibraryCatalogPage({limit, offset}),
    [],
  );

  return usePaginatedRouteData(
    loadLibraryPage,
    refreshVersion,
    libraryCatalogRouteCacheKey,
  );
}

export function useFavoriteCatalogRouteData(refreshVersion: number) {
  const loadFavoritePage = useCallback(
    (offset, limit) => libraryGateway.getFavoriteCatalogPage({limit, offset}),
    [],
  );

  return usePaginatedRouteData(
    loadFavoritePage,
    refreshVersion,
    favoriteCatalogRouteCacheKey,
  );
}

export function useBookDetailRouteData(
  bookId: string,
  refreshVersion: number,
  enabled = true,
) {
  const loadBookDetail = useCallback(
    () => libraryGateway.getBookDetail(bookId),
    [bookId],
  );

  return useCachedRouteData({
    cacheKey: getBookDetailRouteCacheKey(bookId),
    enabled,
    getErrorMessage,
    load: loadBookDetail,
    refreshVersion,
  });
}

function usePaginatedRouteData<T>(
  loadPage: (
    offset: number,
    limit: number,
  ) => Promise<PaginatedCatalogPayload<T>>,
  refreshVersion: number,
  cacheKey: string,
) {
  const cachedEntry =
    readRouteDataCacheEntry<PaginatedRouteCache<T>>(cacheKey);
  const [items, setItems] = useState<T[]>(cachedEntry?.data.items ?? []);
  const [page, setPage] =
    useState<PaginatedCatalogPayload<T> | null>(cachedEntry?.data.page ?? null);
  const [pageKey, setPageKey] = useState(cachedEntry ? cacheKey : '');
  const [error, setError] = useState<string | null>(null);
  const [isInitialLoading, setIsInitialLoading] =
    useState(cachedEntry === null);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const requestIdRef = useRef(0);

  const loadInitialPage = useCallback(async (force = false) => {
    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;
    const entry = force
      ? null
      : readRouteDataCacheEntry<PaginatedRouteCache<T>>(cacheKey);

    if (entry) {
      setItems(entry.data.items);
      setPage(entry.data.page);
      setPageKey(cacheKey);
      setIsInitialLoading(false);
      setError(null);

      if (entry.status === 'fresh') {
        return;
      }
    }

    setError(null);

    try {
      const loadFirstPage = async () => {
        const nextPage = await loadPage(0, initialCatalogPageLimit);

        return {
          items: nextPage.items,
          page: nextPage,
        } satisfies PaginatedRouteCache<T>;
      };
      const nextCache = force || entry?.status === 'stale'
        ? await revalidateRouteData(cacheKey, loadFirstPage)
        : await loadRouteData(cacheKey, loadFirstPage);

      if (requestIdRef.current === requestId) {
        setItems(nextCache.items);
        setPage(nextCache.page);
        setPageKey(cacheKey);
      }
    } catch (loadError) {
      if (requestIdRef.current === requestId) {
        setError(getErrorMessage(loadError));
      }
    } finally {
      if (requestIdRef.current === requestId) {
        setIsInitialLoading(false);
      }
    }
  }, [cacheKey, loadPage]);

  useEffect(() => {
    void loadInitialPage();
  }, [loadInitialPage, refreshVersion]);

  const loadMore = useCallback(async () => {
    if (!page?.hasMore || isLoadingMore) {
      return;
    }

    setIsLoadingMore(true);

    try {
      const nextPage = await loadPage(
        page.offset + page.items.length,
        nextCatalogPageLimit,
      );
      const nextItems = [...items, ...nextPage.items];

      setItems(nextItems);
      setPage(nextPage);
      setPageKey(cacheKey);
      writeRouteDataCache<PaginatedRouteCache<T>>(cacheKey, {
        items: nextItems,
        page: nextPage,
      });
      setError(null);
    } catch (loadError) {
      setError(getErrorMessage(loadError));
    } finally {
      setIsLoadingMore(false);
    }
  }, [cacheKey, isLoadingMore, items, loadPage, page]);

  const currentItems = pageKey === cacheKey
    ? items
    : cachedEntry?.data.items ?? [];
  const currentPage = pageKey === cacheKey
    ? page
    : cachedEntry?.data.page ?? null;

  return {
    error,
    hasMore: currentPage?.hasMore ?? false,
    isInitialLoading: currentPage === null ? true : isInitialLoading,
    isLoadingMore,
    items: currentItems,
    loadMore,
    retry: () => void loadInitialPage(true),
  };
}

function getErrorMessage(error: unknown) {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  return messages.common.requestFailed;
}
