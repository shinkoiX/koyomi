const routeDataTtlMs = 5 * 60 * 1000;

interface RouteDataCacheEntry<T> {
  data: T;
  updatedAt: number;
}

interface PendingRouteDataRequest<T> {
  request: Promise<T>;
}

export type RouteDataCachePredicate = (key: string, data: unknown | null) => boolean;

const routeDataCache = new Map<string, RouteDataCacheEntry<unknown>>();
const routeDataCacheRevisions = new Map<string, number>();
const pendingRouteDataRequests = new Map<string, PendingRouteDataRequest<unknown>>();
let routeDataCacheGeneration = 0;

export function readRouteDataCache<T>(key: string) {
  const entry = routeDataCache.get(key);

  if (!entry) {
    return null;
  }

  if (Date.now() - entry.updatedAt > routeDataTtlMs) {
    routeDataCache.delete(key);
    advanceRouteDataCacheRevision(key);
    return null;
  }

  return entry.data as T;
}

export function writeRouteDataCache<T>(key: string, data: T) {
  routeDataCache.set(key, {
    data,
    updatedAt: Date.now(),
  });
  advanceRouteDataCacheRevision(key);
}

export function updateRouteDataCache<T>(key: string, update: (data: T) => T) {
  const data = readRouteDataCache<T>(key);

  if (data === null) {
    return false;
  }

  pendingRouteDataRequests.delete(key);
  writeRouteDataCache(key, update(data));
  return true;
}

export function findRouteDataCache<TResult>(
  select: (key: string, data: unknown) => TResult | null,
) {
  for (const key of routeDataCache.keys()) {
    const data = readRouteDataCache<unknown>(key);

    if (data === null) {
      continue;
    }

    const result = select(key, data);

    if (result !== null) {
      return result;
    }
  }

  return null;
}

export function prefetchRouteData<T>(key: string, load: () => Promise<T>) {
  return loadRouteData(key, load);
}

export function loadRouteData<T>(key: string, load: () => Promise<T>, options: {force?: boolean} = {}) {
  if (options.force) {
    deleteRouteDataCache(key);
  } else {
    const cachedData = readRouteDataCache<T>(key);

    if (cachedData !== null) {
      return Promise.resolve(cachedData);
    }

    const pendingRequest = pendingRouteDataRequests.get(key);

    if (pendingRequest) {
      return pendingRequest.request as Promise<T>;
    }
  }

  const request = load()
    .then((data) => {
      if (pendingRouteDataRequests.get(key)?.request === request) {
        writeRouteDataCache(key, data);
      }

      return data;
    })
    .finally(() => {
      if (pendingRouteDataRequests.get(key)?.request === request) {
        pendingRouteDataRequests.delete(key);
      }
    });

  pendingRouteDataRequests.set(key, {request});
  advanceRouteDataCacheRevision(key);
  return request;
}

export function deleteRouteDataCache(key: string) {
  routeDataCache.delete(key);
  pendingRouteDataRequests.delete(key);
  advanceRouteDataCacheRevision(key);
}

export function deleteRouteDataCacheByPrefix(prefix: string) {
  deleteRouteDataCacheWhere((key) => key.startsWith(prefix));
}

export function deleteRouteDataCacheWhere(predicate: RouteDataCachePredicate) {
  const matchedKeys = new Set<string>();

  for (const [key, entry] of routeDataCache) {
    if (predicate(key, entry.data)) {
      matchedKeys.add(key);
    }
  }

  for (const key of pendingRouteDataRequests.keys()) {
    if (predicate(key, null)) {
      matchedKeys.add(key);
    }
  }

  for (const key of matchedKeys) {
    deleteRouteDataCache(key);
  }
}

export function createRouteDataCacheRollback(predicate: RouteDataCachePredicate) {
  const entries = [...routeDataCache.entries()]
    .filter(([key, entry]) => predicate(key, entry.data))
    .map(([key, entry]) => [key, {...entry}] as const);
  const trackedKeys = new Set(entries.map(([key]) => key));
  let sealedGeneration = routeDataCacheGeneration;
  let sealedRevisions = new Map<string, number>();

  return {
    rollback() {
      if (
        sealedGeneration !== routeDataCacheGeneration
        || [...sealedRevisions].some(
          ([key, revision]) => getRouteDataCacheRevision(key) !== revision,
        )
      ) {
        return false;
      }

      deleteRouteDataCacheWhere(predicate);

      for (const [key, entry] of entries) {
        routeDataCache.set(key, entry);
        advanceRouteDataCacheRevision(key);
      }

      return true;
    },
    seal() {
      for (const [key, entry] of routeDataCache) {
        if (predicate(key, entry.data)) {
          trackedKeys.add(key);
        }
      }

      for (const key of pendingRouteDataRequests.keys()) {
        if (predicate(key, null)) {
          trackedKeys.add(key);
        }
      }

      sealedGeneration = routeDataCacheGeneration;
      sealedRevisions = new Map(
        [...trackedKeys].map((key) => [key, getRouteDataCacheRevision(key)]),
      );
    },
  };
}

export function clearRouteDataCache() {
  routeDataCache.clear();
  routeDataCacheRevisions.clear();
  pendingRouteDataRequests.clear();
  routeDataCacheGeneration += 1;
}

function advanceRouteDataCacheRevision(key: string) {
  routeDataCacheRevisions.set(key, getRouteDataCacheRevision(key) + 1);
}

function getRouteDataCacheRevision(key: string) {
  return routeDataCacheRevisions.get(key) ?? 0;
}
