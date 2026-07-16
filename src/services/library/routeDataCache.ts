export type RouteDataCacheEntryStatus = 'fresh' | 'stale';

export interface RouteDataCacheEntry<T> {
  data: T;
  status: RouteDataCacheEntryStatus;
  updatedAt: number;
}

export interface RouteDataCacheMetrics {
  entryCount: number;
  evictions: number;
  freshHits: number;
  misses: number;
  pendingRequestCount: number;
  requestDeduplications: number;
  requestStarts: number;
  staleHits: number;
  writes: number;
}

interface StoredRouteDataCacheEntry<T> {
  data: T;
  updatedAt: number;
}

interface RouteDataCacheStoreOptions {
  freshTtlMs: number;
  maxEntries: number;
  now?: () => number;
  staleTtlMs: number;
}

interface RouteDataCacheCounters {
  evictions: number;
  freshHits: number;
  misses: number;
  requestDeduplications: number;
  requestStarts: number;
  staleHits: number;
  writes: number;
}

export interface RouteDataCacheStore {
  clear: () => void;
  getMetrics: () => RouteDataCacheMetrics;
  invalidate: (key: string) => void;
  invalidatePrefix: (prefix: string) => void;
  load: <T>(key: string, load: () => Promise<T>) => Promise<T>;
  loadStaleWhileRevalidate: <T>(key: string, load: () => Promise<T>) => Promise<T>;
  prefetch: <T>(key: string, load: () => Promise<T>) => Promise<T>;
  read: <T>(key: string) => RouteDataCacheEntry<T> | null;
  refresh: <T>(key: string, load: () => Promise<T>) => Promise<T>;
  write: <T>(key: string, data: T) => void;
}

export const routeDataCacheFreshTtlMs = 5 * 60 * 1000;
export const routeDataCacheStaleTtlMs = 30 * 60 * 1000;
export const routeDataCacheEntryLimit = 120;

export function createRouteDataCacheStore({
  freshTtlMs,
  maxEntries,
  now = Date.now,
  staleTtlMs,
}: RouteDataCacheStoreOptions): RouteDataCacheStore {
  const entries = new Map<string, StoredRouteDataCacheEntry<unknown>>();
  const pendingRequests = new Map<string, Promise<unknown>>();
  const counters = createEmptyCounters();

  function read<T>(key: string): RouteDataCacheEntry<T> | null {
    const entry = entries.get(key);

    if (!entry) {
      counters.misses += 1;
      return null;
    }

    const ageMs = now() - entry.updatedAt;

    if (ageMs > staleTtlMs) {
      entries.delete(key);
      counters.misses += 1;
      return null;
    }

    entries.delete(key);
    entries.set(key, entry);

    const status = ageMs > freshTtlMs ? 'stale' : 'fresh';

    if (status === 'fresh') {
      counters.freshHits += 1;
    } else {
      counters.staleHits += 1;
    }

    return {
      data: entry.data as T,
      status,
      updatedAt: entry.updatedAt,
    };
  }

  function write<T>(key: string, data: T) {
    entries.delete(key);
    entries.set(key, {
      data,
      updatedAt: now(),
    });
    counters.writes += 1;

    while (entries.size > maxEntries) {
      const oldestKey = entries.keys().next().value as string | undefined;

      if (oldestKey === undefined) {
        return;
      }

      entries.delete(oldestKey);
      counters.evictions += 1;
    }
  }

  function refresh<T>(key: string, load: () => Promise<T>) {
    const pendingRequest = pendingRequests.get(key);

    if (pendingRequest) {
      counters.requestDeduplications += 1;
      return pendingRequest as Promise<T>;
    }

    counters.requestStarts += 1;
    const request = load()
      .then((data) => {
        if (pendingRequests.get(key) === request) {
          write(key, data);
        }

        return data;
      })
      .finally(() => {
        if (pendingRequests.get(key) === request) {
          pendingRequests.delete(key);
        }
      });

    pendingRequests.set(key, request);
    return request;
  }

  function load<T>(key: string, loadValue: () => Promise<T>) {
    const entry = read<T>(key);

    return entry
      ? Promise.resolve(entry.data)
      : refresh(key, loadValue);
  }

  function prefetch<T>(key: string, loadValue: () => Promise<T>) {
    const entry = read<T>(key);

    return entry?.status === 'fresh'
      ? Promise.resolve(entry.data)
      : refresh(key, loadValue);
  }

  function loadStaleWhileRevalidate<T>(key: string, loadValue: () => Promise<T>) {
    const entry = read<T>(key);

    if (!entry) {
      return refresh(key, loadValue);
    }

    if (entry.status === 'stale') {
      void refresh(key, loadValue).catch(() => undefined);
    }

    return Promise.resolve(entry.data);
  }

  function clear() {
    entries.clear();
    pendingRequests.clear();
    Object.assign(counters, createEmptyCounters());
  }

  function invalidatePrefix(prefix: string) {
    for (const key of entries.keys()) {
      if (key.startsWith(prefix)) {
        entries.delete(key);
      }
    }

    for (const key of pendingRequests.keys()) {
      if (key.startsWith(prefix)) {
        pendingRequests.delete(key);
      }
    }
  }

  return {
    clear,
    getMetrics: () => ({
      ...counters,
      entryCount: entries.size,
      pendingRequestCount: pendingRequests.size,
    }),
    invalidate: (key) => entries.delete(key),
    invalidatePrefix,
    load,
    loadStaleWhileRevalidate,
    prefetch,
    read,
    refresh,
    write,
  };
}

const routeDataCacheStore = createRouteDataCacheStore({
  freshTtlMs: routeDataCacheFreshTtlMs,
  maxEntries: routeDataCacheEntryLimit,
  staleTtlMs: routeDataCacheStaleTtlMs,
});

export function readRouteDataCacheEntry<T>(key: string) {
  return routeDataCacheStore.read<T>(key);
}

export function readRouteDataCache<T>(key: string) {
  return readRouteDataCacheEntry<T>(key)?.data ?? null;
}

export function writeRouteDataCache<T>(key: string, data: T) {
  routeDataCacheStore.write(key, data);
}

export function prefetchRouteData<T>(key: string, load: () => Promise<T>) {
  return routeDataCacheStore.prefetch(key, load);
}

export function revalidateRouteData<T>(key: string, load: () => Promise<T>) {
  return routeDataCacheStore.refresh(key, load);
}

export function loadStaleWhileRevalidateRouteData<T>(
  key: string,
  load: () => Promise<T>,
) {
  return routeDataCacheStore.loadStaleWhileRevalidate(key, load);
}

export function loadRouteData<T>(
  key: string,
  load: () => Promise<T>,
  options: {force?: boolean} = {},
) {
  if (options.force) {
    routeDataCacheStore.invalidate(key);
    return routeDataCacheStore.refresh(key, load);
  }

  return routeDataCacheStore.load(key, load);
}

export function invalidateRouteDataCache(key: string) {
  routeDataCacheStore.invalidate(key);
}

export function invalidateRouteDataCachePrefix(prefix: string) {
  routeDataCacheStore.invalidatePrefix(prefix);
}

export function getRouteDataCacheMetrics() {
  return routeDataCacheStore.getMetrics();
}

export function clearRouteDataCache() {
  routeDataCacheStore.clear();
}

function createEmptyCounters(): RouteDataCacheCounters {
  return {
    evictions: 0,
    freshHits: 0,
    misses: 0,
    requestDeduplications: 0,
    requestStarts: 0,
    staleHits: 0,
    writes: 0,
  };
}
