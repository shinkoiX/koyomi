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

const initialPageLimit = 30;
const nextPageLimit = 60;

export function useHomeCatalogRouteData(refreshVersion: number) {
  const loadHomeCatalog = useCallback(() => libraryGateway.getHomeCatalog(), []);

  return useRouteData(loadHomeCatalog, [refreshVersion]);
}

export function useSettingsShelvesRouteData(refreshVersion: number) {
  const loadSettingsShelves = useCallback(() => libraryGateway.getSettingsShelfCards(), []);

  return useRouteData<SettingsShelfCard[]>(loadSettingsShelves, [refreshVersion]);
}

export function useShelfCatalogRouteData(shelfId: string, refreshVersion: number) {
  const loadShelfCatalog = useCallback(
    () => libraryGateway.getShelfCatalogPage(shelfId, {limit: initialPageLimit, offset: 0}),
    [shelfId],
  );
  const routeData = useRouteData(
    loadShelfCatalog,
    [refreshVersion, shelfId],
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

  return usePaginatedRouteData(loadLibraryPage, refreshVersion);
}

export function useFavoriteCatalogRouteData(refreshVersion: number) {
  const loadFavoritePage = useCallback(
    (offset, limit) => libraryGateway.getFavoriteCatalogPage({limit, offset}),
    [],
  );

  return usePaginatedRouteData(loadFavoritePage, refreshVersion);
}

export function useBookDetailRouteData(bookId: string, refreshVersion: number) {
  const loadBookDetail = useCallback(() => libraryGateway.getBookDetail(bookId), [bookId]);

  return useRouteData(loadBookDetail, [bookId, refreshVersion]);
}

function useRouteData<T>(load: () => Promise<T>, deps: ReadonlyArray<unknown>) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const requestIdRef = useRef(0);

  const loadData = useCallback(async () => {
    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;
    setIsLoading(true);
    setError(null);

    try {
      const nextData = await load();

      if (requestIdRef.current === requestId) {
        setData(nextData);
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
  }, deps);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  return {
    data,
    error,
    isLoading,
    retry: loadData,
  };
}

function usePaginatedRouteData<T>(
  loadPage: (offset: number, limit: number) => Promise<PaginatedCatalogPayload<T>>,
  refreshVersion: number,
) {
  const [items, setItems] = useState<T[]>([]);
  const [page, setPage] = useState<PaginatedCatalogPayload<T> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const requestIdRef = useRef(0);

  const loadInitialPage = useCallback(async () => {
    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;
    setIsInitialLoading(true);
    setError(null);

    try {
      const nextPage = await loadPage(0, initialPageLimit);

      if (requestIdRef.current === requestId) {
        setItems(nextPage.items);
        setPage(nextPage);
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
  }, [loadPage, refreshVersion]);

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
      setItems((currentItems) => [...currentItems, ...nextPage.items]);
      setPage(nextPage);
      setError(null);
    } catch (loadError) {
      setError(getErrorMessage(loadError));
    } finally {
      setIsLoadingMore(false);
    }
  }, [isLoadingMore, loadPage, page]);

  return {
    error,
    hasMore: page?.hasMore ?? false,
    isInitialLoading,
    isLoadingMore,
    items,
    loadMore,
    retry: loadInitialPage,
  };
}

function getErrorMessage(error: unknown) {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  return messages.common.requestFailed;
}
