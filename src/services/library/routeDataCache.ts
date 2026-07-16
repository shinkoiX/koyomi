export type RouteDataCacheEntryStatus = 'fresh' | 'stale';
export type RouteDataCachePredicate = (
  key: string,
  data: unknown | null,
) => boolean;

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

export interface RouteDataCacheRollback {
  rollback: () => boolean;
  seal: () => void;
}

interface StoredRouteDataCacheEntry<T> {
  data: T;
  updatedAt: number;
}

interface PendingRouteDataRequest<T> {
  request: Promise<T>;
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
  createRollback: (
    predicate: RouteDataCachePredicate,
  ) => RouteDataCacheRollback;
  find: <TResult>(
    select: (key: string, data: unknown) => TResult | null,
  ) => TResult | null;
  getMetrics: () => RouteDataCacheMetrics;
  invalidate: (key: string) => void;
  invalidatePrefix: (prefix: string) => void;
  invalidateWhere: (predicate: RouteDataCachePredicate) => void;
  load: <T>(key: string, load: () => Promise<T>) => Promise<T>;
  loadStaleWhileRevalidate: <T>(
    key: string,
    load: () => Promise<T>,
  ) => Promise<T>;
  prefetch: <T>(key: string, load: () => Promise<T>) => Promise<T>;
  read: <T>(key: string) => RouteDataCacheEntry<T> | null;
  refresh: <T>(key: string, load: () => Promise<T>) => Promise<T>;
  update: <T>(key: string, update: (data: T) => T) => boolean;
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
  const pendingRequests =
    new Map<string, PendingRouteDataRequest<unknown>>();
  const revisions = new Map<string, number>();
  const counters = createEmptyCounters();
  let generation = 0;

  function read<T>(key: string): RouteDataCacheEntry<T> | null {
    const entry = entries.get(key);

    if (!entry) {
      counters.misses += 1;
      return null;
    }

    const ageMs = now() - entry.updatedAt;

    if (ageMs > staleTtlMs) {
      invalidate(key);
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
    pendingRequests.delete(key);
    writeEntry(key, data, now());
  }

  function update<T>(key: string, updateValue: (data: T) => T) {
    const entry = read<T>(key);

    if (!entry) {
      return false;
    }

    write(key, updateValue(entry.data));
    return true;
  }

  function find<TResult>(
    select: (key: string, data: unknown) => TResult | null,
  ) {
    for (const key of [...entries.keys()]) {
      const entry = read<unknown>(key);

      if (!entry) {
        continue;
      }

      const result = select(key, entry.data);

      if (result !== null) {
        return result;
      }
    }

    return null;
  }

  function refresh<T>(key: string, loadValue: () => Promise<T>) {
    const pendingRequest = pendingRequests.get(key);

    if (pendingRequest) {
      counters.requestDeduplications += 1;
      return pendingRequest.request as Promise<T>;
    }

    counters.requestStarts += 1;
    const pending: PendingRouteDataRequest<T> = {
      request: loadValue(),
    };
    pending.request = pending.request
      .then((data) => {
        if (pendingRequests.get(key) === pending) {
          pendingRequests.delete(key);
          writeEntry(key, data, now());
        }

        return data;
      })
      .finally(() => {
        if (pendingRequests.get(key) === pending) {
          pendingRequests.delete(key);
        }
      });

    pendingRequests.set(key, pending as PendingRouteDataRequest<unknown>);
    advanceRevision(key);
    return pending.request;
  }

  function load<T>(key: string, loadValue: () => Promise<T>) {
    const entry = read<T>(key);

    return entry?.status === 'fresh'
      ? Promise.resolve(entry.data)
      : refresh(key, loadValue);
  }

  function prefetch<T>(key: string, loadValue: () => Promise<T>) {
    return load(key, loadValue);
  }

  function loadStaleWhileRevalidate<T>(
    key: string,
    loadValue: () => Promise<T>,
  ) {
    const entry = read<T>(key);

    if (!entry) {
      return refresh(key, loadValue);
    }

    if (entry.status === 'stale') {
      void refresh(key, loadValue).catch(() => undefined);
    }

    return Promise.resolve(entry.data);
  }

  function invalidate(key: string) {
    entries.delete(key);
    pendingRequests.delete(key);
    advanceRevision(key);
  }

  function invalidateWhere(predicate: RouteDataCachePredicate) {
    const matchedKeys = new Set<string>();

    for (const [key, entry] of entries) {
      if (predicate(key, entry.data)) {
        matchedKeys.add(key);
      }
    }

    for (const key of pendingRequests.keys()) {
      if (predicate(key, null)) {
        matchedKeys.add(key);
      }
    }

    for (const key of matchedKeys) {
      invalidate(key);
    }
  }

  function invalidatePrefix(prefix: string) {
    invalidateWhere((key) => key.startsWith(prefix));
  }

  function createRollback(
    predicate: RouteDataCachePredicate,
  ): RouteDataCacheRollback {
    const snapshot = [...entries.entries()]
      .filter(([key, entry]) => predicate(key, entry.data))
      .map(([key, entry]) => [key, {...entry}] as const);
    const trackedKeys = new Set(snapshot.map(([key]) => key));
    let sealedGeneration = generation;
    let sealedRevisions = new Map<string, number>();

    return {
      rollback() {
        if (
          sealedGeneration !== generation
          || [...sealedRevisions].some(
            ([key, revision]) => getRevision(key) !== revision,
          )
        ) {
          return false;
        }

        invalidateWhere(predicate);

        for (const [key, entry] of snapshot) {
          entries.delete(key);
          entries.set(key, entry);
          advanceRevision(key);
        }

        enforceEntryLimit();
        return true;
      },
      seal() {
        for (const [key, entry] of entries) {
          if (predicate(key, entry.data)) {
            trackedKeys.add(key);
          }
        }

        for (const key of pendingRequests.keys()) {
          if (predicate(key, null)) {
            trackedKeys.add(key);
          }
        }

        sealedGeneration = generation;
        sealedRevisions = new Map(
          [...trackedKeys].map((key) => [key, getRevision(key)]),
        );
      },
    };
  }

  function clear() {
    entries.clear();
    pendingRequests.clear();
    revisions.clear();
    generation += 1;
    Object.assign(counters, createEmptyCounters());
  }

  function writeEntry<T>(key: string, data: T, updatedAt: number) {
    entries.delete(key);
    entries.set(key, {data, updatedAt});
    advanceRevision(key);
    counters.writes += 1;
    enforceEntryLimit();
  }

  function enforceEntryLimit() {
    while (entries.size > maxEntries) {
      const oldestKey = entries.keys().next().value as string | undefined;

      if (oldestKey === undefined) {
        return;
      }

      entries.delete(oldestKey);
      advanceRevision(oldestKey);
      counters.evictions += 1;
    }
  }

  function advanceRevision(key: string) {
    revisions.set(key, getRevision(key) + 1);
  }

  function getRevision(key: string) {
    return revisions.get(key) ?? 0;
  }

  return {
    clear,
    createRollback,
    find,
    getMetrics: () => ({
      ...counters,
      entryCount: entries.size,
      pendingRequestCount: pendingRequests.size,
    }),
    invalidate,
    invalidatePrefix,
    invalidateWhere,
    load,
    loadStaleWhileRevalidate,
    prefetch,
    read,
    refresh,
    update,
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

export function updateRouteDataCache<T>(
  key: string,
  update: (data: T) => T,
) {
  return routeDataCacheStore.update(key, update);
}

export function findRouteDataCache<TResult>(
  select: (key: string, data: unknown) => TResult | null,
) {
  return routeDataCacheStore.find(select);
}

export function prefetchRouteData<T>(
  key: string,
  load: () => Promise<T>,
) {
  return routeDataCacheStore.prefetch(key, load);
}

export function revalidateRouteData<T>(
  key: string,
  load: () => Promise<T>,
) {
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

export function deleteRouteDataCache(key: string) {
  invalidateRouteDataCache(key);
}

export function invalidateRouteDataCachePrefix(prefix: string) {
  routeDataCacheStore.invalidatePrefix(prefix);
}

export function deleteRouteDataCacheByPrefix(prefix: string) {
  invalidateRouteDataCachePrefix(prefix);
}

export function deleteRouteDataCacheWhere(
  predicate: RouteDataCachePredicate,
) {
  routeDataCacheStore.invalidateWhere(predicate);
}

export function createRouteDataCacheRollback(
  predicate: RouteDataCachePredicate,
) {
  return routeDataCacheStore.createRollback(predicate);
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
