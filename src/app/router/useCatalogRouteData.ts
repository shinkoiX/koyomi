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
import {messages} from '@/i18n';
import {libraryGateway} from '@/services/library/libraryGateway';
import {loadRouteData, readRouteDataCache, writeRouteDataCache} from '@/services/library/routeDataCache';

import {
  catalogRouteCacheKeys,
  initialCatalogPageLimit,
  loadPaginatedRouteCache,
  type PaginatedRouteCache,
} from './catalogRouteCache';

const nextPageLimit = 60;

export function useHomeCatalogRouteData(refreshVersion: number) {
  const loadHomeCatalog = useCallback(async () => {
    const performanceSpan = startHomeCatalogRequestPerformance();

    try {
      return await libraryGateway.getHomeCatalog();
    } finally {
      performanceSpan.complete();
    }
  }, []);

  return useRouteData(loadHomeCatalog, catalogRouteCacheKeys.home, refreshVersion);
}

export function useSettingsShelvesRouteData(refreshVersion: number) {
  const loadSettingsShelves = useCallback(() => libraryGateway.getSettingsShelfCards(), []);

  return useRouteData<SettingsShelfCard[]>(
    loadSettingsShelves,
    catalogRouteCacheKeys.settingsShelves,
    refreshVersion,
  );
}

export function useShelfCatalogRouteData(shelfId: string, refreshVersion: number) {
  const loadShelfCatalog = useCallback(
    () => libraryGateway.getShelfCatalogPage(
      shelfId,
      {limit: initialCatalogPageLimit, offset: 0},
    ),
    [shelfId],
  );
  const routeData = useRouteData(
    loadShelfCatalog,
    `shelf:${shelfId}:catalog`,
    refreshVersion,
  );
  const [books, setBooks] = useState<LibraryBook[]>([]);
  const [page, setPage] = useState<PaginatedCatalogPayload<LibraryBook> | null>(null);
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
        limit: nextPageLimit,
        offset: page.offset + page.items.length,
      });
      setBooks((current) => [...current, ...nextPage.books.items]);
      setPage(nextPage.books);
    } finally {
      setIsLoadingMore(false);
    }
  }, [isLoadingMore, page, shelfId]);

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
    catalogRouteCacheKeys.library,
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
    catalogRouteCacheKeys.favorite,
  );
}

export function useBookDetailRouteData(bookId: string, refreshVersion: number) {
  const loadBookDetail = useCallback(() => libraryGateway.getBookDetail(bookId), [bookId]);

  return useRouteData(loadBookDetail, `book:${bookId}`, refreshVersion);
}

function useRouteData<T>(load: () => Promise<T>, cacheKey: string, refreshVersion: number) {
  const cachedData = readRouteDataCache<T>(cacheKey);
  const [data, setData] = useState<T | null>(cachedData);
  const [dataKey, setDataKey] = useState(cachedData ? cacheKey : '');
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(cachedData === null);
  const [loadedRefreshVersion, setLoadedRefreshVersion] = useState(
    cachedData === null ? -1 : refreshVersion,
  );
  const requestIdRef = useRef(0);

  const loadData = useCallback(async (
    force: boolean,
    targetRefreshVersion: number,
  ) => {
    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;
    const cachedValue = force ? null : readRouteDataCache<T>(cacheKey);

    if (cachedValue !== null) {
      setData(cachedValue);
      setDataKey(cacheKey);
      setIsLoading(false);
      setLoadedRefreshVersion(targetRefreshVersion);
      setError(null);
      return;
    }

    setError(null);

    try {
      const nextData = await loadRouteData(cacheKey, load, {force});

      if (requestIdRef.current === requestId) {
        setData(nextData);
        setDataKey(cacheKey);
        setLoadedRefreshVersion(targetRefreshVersion);
      }
    } catch (loadError) {
      if (requestIdRef.current === requestId) {
        setError(getErrorMessage(loadError));
      }
    } finally {
      if (requestIdRef.current === requestId) {
        setIsLoading(false);
      }
    }
  }, [cacheKey, load]);

  useEffect(() => {
    void loadData(false, refreshVersion);
  }, [loadData, refreshVersion]);

  const currentData = dataKey === cacheKey ? data : cachedData;

  return {
    data: currentData,
    error,
    isLoading: currentData === null ? true : isLoading,
    loadedRefreshVersion,
    retry: () => loadData(true, refreshVersion),
  };
}

function usePaginatedRouteData<T>(
  loadPage: (offset: number, limit: number) => Promise<PaginatedCatalogPayload<T>>,
  refreshVersion: number,
  cacheKey: string,
) {
  const cachedPage = readRouteDataCache<PaginatedRouteCache<T>>(cacheKey);
  const [items, setItems] = useState<T[]>(cachedPage?.items ?? []);
  const [page, setPage] = useState<PaginatedCatalogPayload<T> | null>(cachedPage?.page ?? null);
  const [pageKey, setPageKey] = useState(cachedPage ? cacheKey : '');
  const [error, setError] = useState<string | null>(null);
  const [isInitialLoading, setIsInitialLoading] = useState(cachedPage === null);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const requestIdRef = useRef(0);

  const loadInitialPage = useCallback(async (force = false) => {
    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;
    setError(null);

    try {
      const nextCache = await loadPaginatedRouteCache(cacheKey, loadPage, {force});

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
      const nextPage = await loadPage(page.offset + page.items.length, nextPageLimit);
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

  const currentItems = pageKey === cacheKey ? items : cachedPage?.items ?? [];
  const currentPage = pageKey === cacheKey ? page : cachedPage?.page ?? null;

  return {
    error,
    hasMore: currentPage?.hasMore ?? false,
    isInitialLoading: currentPage === null ? true : isInitialLoading,
    isLoadingMore,
    items: currentItems,
    loadMore,
    retry: () => loadInitialPage(true),
  };
}

function getErrorMessage(error: unknown) {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  return messages.common.requestFailed;
}
