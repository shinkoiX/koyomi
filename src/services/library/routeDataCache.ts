const routeDataTtlMs = 5 * 60 * 1000;

interface RouteDataCacheEntry<T> {
  data: T;
  updatedAt: number;
}

interface PendingRouteDataRequest<T> {
  request: Promise<T>;
}

const routeDataCache = new Map<string, RouteDataCacheEntry<unknown>>();
const pendingRouteDataRequests = new Map<string, PendingRouteDataRequest<unknown>>();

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

export function prefetchRouteData<T>(key: string, load: () => Promise<T>) {
  return loadRouteData(key, load);
}

export function loadRouteData<T>(key: string, load: () => Promise<T>, options: {force?: boolean} = {}) {
  if (options.force) {
    routeDataCache.delete(key);
    pendingRouteDataRequests.delete(key);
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
  return request;
}

export function clearRouteDataCache() {
  routeDataCache.clear();
  pendingRouteDataRequests.clear();
}
