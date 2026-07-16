import {useCallback, useEffect, useRef, useState} from 'react';

import {
  invalidateRouteDataCache,
  loadRouteData,
  readRouteDataCacheEntry,
  revalidateRouteData,
} from '@/services/library/routeDataCache';

interface UseCachedRouteDataInput<T> {
  cacheKey: string;
  enabled?: boolean;
  getErrorMessage: (error: unknown) => string;
  load: () => Promise<T>;
  refreshVersion: number;
}

interface CachedRouteDataState<T> {
  cacheKey: string;
  data: T | null;
  error: string | null;
  isLoading: boolean;
  isRefreshing: boolean;
  loadedRefreshVersion: number;
}

export function useCachedRouteData<T>({
  cacheKey,
  enabled = true,
  getErrorMessage,
  load,
  refreshVersion,
}: UseCachedRouteDataInput<T>) {
  const cachedEntry = enabled ? readRouteDataCacheEntry<T>(cacheKey) : null;
  const [state, setState] = useState<CachedRouteDataState<T>>(() => (
    createCachedRouteDataState(
      cacheKey,
      cachedEntry?.data ?? null,
      cachedEntry ? refreshVersion : -1,
    )
  ));
  const requestIdRef = useRef(0);
  const stateRef = useRef(state);
  const currentState = state.cacheKey === cacheKey
    ? state
    : createCachedRouteDataState(
      cacheKey,
      cachedEntry?.data ?? null,
      cachedEntry ? refreshVersion : -1,
    );

  stateRef.current = state;

  const loadData = useCallback(async (force = false) => {
    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;

    if (!enabled) {
      setState(createCachedRouteDataState(cacheKey, null, -1, false));
      return;
    }

    const entry = force ? null : readRouteDataCacheEntry<T>(cacheKey);
    const retainedData = entry?.data ?? (
      stateRef.current.cacheKey === cacheKey ? stateRef.current.data : null
    );

    if (entry?.status === 'fresh') {
      setState(createCachedRouteDataState(cacheKey, entry.data, refreshVersion, false));
      return;
    }

    setState({
      cacheKey,
      data: retainedData,
      error: null,
      isLoading: retainedData === null,
      isRefreshing: retainedData !== null,
      loadedRefreshVersion: stateRef.current.cacheKey === cacheKey
        ? stateRef.current.loadedRefreshVersion
        : -1,
    });

    try {
      const nextData = force || entry?.status === 'stale'
        ? await revalidateRouteData(cacheKey, load)
        : await loadRouteData(cacheKey, load);

      if (requestIdRef.current === requestId) {
        setState(createCachedRouteDataState(cacheKey, nextData, refreshVersion, false));
      }
    } catch (loadError) {
      if (requestIdRef.current === requestId) {
        setState({
          cacheKey,
          data: retainedData,
          error: getErrorMessage(loadError),
          isLoading: false,
          isRefreshing: false,
          loadedRefreshVersion: stateRef.current.cacheKey === cacheKey
            ? stateRef.current.loadedRefreshVersion
            : -1,
        });
      }
    }
  }, [cacheKey, enabled, getErrorMessage, load, refreshVersion]);

  useEffect(() => {
    void loadData();

    return () => {
      requestIdRef.current += 1;
    };
  }, [loadData]);

  return {
    ...currentState,
    retry: () => {
      invalidateRouteDataCache(cacheKey);
      void loadData(true);
    },
  };
}

function createCachedRouteDataState<T>(
  cacheKey: string,
  data: T | null,
  loadedRefreshVersion: number,
  isLoading = data === null,
): CachedRouteDataState<T> {
  return {
    cacheKey,
    data,
    error: null,
    isLoading,
    isRefreshing: false,
    loadedRefreshVersion,
  };
}
