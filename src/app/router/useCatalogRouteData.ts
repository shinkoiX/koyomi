import {useCallback, useEffect, useRef, useState} from 'react';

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

const initialPageLimit = 30;
const nextPageLimit = 60;
export const homeCatalogRouteCacheKey = 'home';

interface PaginatedRouteCache<T> {
  items: T[];
  page: PaginatedCatalogPayload<T>;
}

export function useHomeCatalogRouteData(refreshVersion: number) {
  const loadHomeCatalog = useCallback(() => libraryGateway.getHomeCatalog(), []);

  return useRouteData(loadHomeCatalog, [refreshVersion], homeCatalogRouteCacheKey);
}

export function useSettingsShelvesRouteData(refreshVersion: number) {
  const loadSettingsShelves = useCallback(() => libraryGateway.getSettingsShelfCards(), []);

  return useRouteData<SettingsShelfCard[]>(loadSettingsShelves, [refreshVersion], 'settings:shelves');
}

export function useShelfCatalogRouteData(shelfId: string, refreshVersion: number) {
  const loadShelfCatalog = useCallback(
    () => libraryGateway.getShelfCatalogPage(shelfId, {limit: initialPageLimit, offset: 0}),
    [shelfId],
  );
  const routeData = useRouteData(
    loadShelfCatalog,
    [refreshVersion, shelfId],
    `shelf:${shelfId}:catalog`,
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

  return usePaginatedRouteData(loadLibraryPage, refreshVersion, 'library');
}

export function useFavoriteCatalogRouteData(refreshVersion: number) {
  const loadFavoritePage = useCallback(
    (offset, limit) => libraryGateway.getFavoriteCatalogPage({limit, offset}),
    [],
  );

  return usePaginatedRouteData(loadFavoritePage, refreshVersion, 'favorites');
}

export function useBookDetailRouteData(bookId: string, refreshVersion: number) {
  const loadBookDetail = useCallback(() => libraryGateway.getBookDetail(bookId), [bookId]);

  return useRouteData(loadBookDetail, [bookId, refreshVersion], `book:${bookId}`);
}

function useRouteData<T>(load: () => Promise<T>, deps: ReadonlyArray<unknown>, cacheKey: string) {
  const cachedData = readRouteDataCache<T>(cacheKey);
  const [data, setData] = useState<T | null>(cachedData);
  const [dataKey, setDataKey] = useState(cachedData ? cacheKey : '');
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(cachedData === null);
  const requestIdRef = useRef(0);

  const loadData = useCallback(async (force = false) => {
    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;
    const cachedValue = force ? null : readRouteDataCache<T>(cacheKey);

    if (cachedValue) {
      setData(cachedValue);
      setDataKey(cacheKey);
      setIsLoading(false);
      setError(null);
      return;
    }

    setIsLoading(cachedValue === null);
    setError(null);

    try {
      const nextData = await loadRouteData(cacheKey, load, {force});

      if (requestIdRef.current === requestId) {
        setData(nextData);
        setDataKey(cacheKey);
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
  }, [...deps, cacheKey]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const currentData = dataKey === cacheKey ? data : cachedData;

  return {
    data: currentData,
    error,
    isLoading: currentData === null ? true : isLoading,
    retry: () => loadData(true),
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
    const cachedValue = force ? null : readRouteDataCache<PaginatedRouteCache<T>>(cacheKey);

    if (cachedValue) {
      setItems(cachedValue.items);
      setPage(cachedValue.page);
      setPageKey(cacheKey);
      setIsInitialLoading(false);
      setError(null);
      return;
    }

    setIsInitialLoading(cachedValue === null);
    setError(null);

    try {
      const nextPage = await loadPage(0, initialPageLimit);

      if (requestIdRef.current === requestId) {
        setItems(nextPage.items);
        setPage(nextPage);
        setPageKey(cacheKey);
        writeRouteDataCache<PaginatedRouteCache<T>>(cacheKey, {
          items: nextPage.items,
          page: nextPage,
        });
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
  }, [cacheKey, loadPage, refreshVersion]);

  useEffect(() => {
    void loadInitialPage();
  }, [loadInitialPage]);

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
