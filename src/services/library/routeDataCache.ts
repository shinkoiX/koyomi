const routeDataTtlMs = 5 * 60 * 1000;

interface RouteDataCacheEntry<T> {
  data: T;
  updatedAt: number;
}

const routeDataCache = new Map<string, RouteDataCacheEntry<unknown>>();

export function readRouteDataCache<T>(key: string) {
  const entry = routeDataCache.get(key);

  if (!entry) {
    return null;
  }

  if (Date.now() - entry.updatedAt > routeDataTtlMs) {
    routeDataCache.delete(key);
    return null;
  }

  return entry.data as T;
}

export function writeRouteDataCache<T>(key: string, data: T) {
  routeDataCache.set(key, {
    data,
    updatedAt: Date.now(),
  });
}

export function clearRouteDataCache() {
  routeDataCache.clear();
}
