interface RouteScrollPositionCache {
  clear: () => void;
  getEntryCount: () => number;
  read: (routeKey: string) => number | null;
  write: (routeKey: string, scrollTop: number) => void;
}

export const routeScrollPositionCacheEntryLimit = 40;

export function createRouteScrollPositionCache(
  entryLimit = routeScrollPositionCacheEntryLimit,
): RouteScrollPositionCache {
  const positions = new Map<string, number>();

  function read(routeKey: string) {
    const scrollTop = positions.get(routeKey);

    if (scrollTop === undefined) {
      return null;
    }

    positions.delete(routeKey);
    positions.set(routeKey, scrollTop);
    return scrollTop;
  }

  function write(routeKey: string, scrollTop: number) {
    positions.delete(routeKey);
    positions.set(routeKey, scrollTop);

    while (positions.size > entryLimit) {
      const oldestRouteKey = positions.keys().next().value as string | undefined;

      if (oldestRouteKey === undefined) {
        return;
      }

      positions.delete(oldestRouteKey);
    }
  }

  return {
    clear: () => positions.clear(),
    getEntryCount: () => positions.size,
    read,
    write,
  };
}

const routeScrollPositionCache = createRouteScrollPositionCache();

export function getRouteScrollPosition(routeKey: string) {
  return routeScrollPositionCache.read(routeKey);
}

export function setRouteScrollPosition(routeKey: string, scrollTop: number) {
  routeScrollPositionCache.write(routeKey, scrollTop);
}

export function clearRouteScrollPositionCache() {
  routeScrollPositionCache.clear();
}
