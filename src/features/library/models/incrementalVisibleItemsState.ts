interface IncrementalVisibleItemsStateCache {
  clear: () => void;
  getEntryCount: () => number;
  read: (key: string) => number | null;
  write: (key: string, visibleCount: number) => void;
}

export const incrementalVisibleItemsStateEntryLimit = 40;

export function createIncrementalVisibleItemsStateCache(
  entryLimit = incrementalVisibleItemsStateEntryLimit,
): IncrementalVisibleItemsStateCache {
  const visibleCounts = new Map<string, number>();

  function read(key: string) {
    const visibleCount = visibleCounts.get(key);

    if (visibleCount === undefined) {
      return null;
    }

    visibleCounts.delete(key);
    visibleCounts.set(key, visibleCount);
    return visibleCount;
  }

  function write(key: string, visibleCount: number) {
    visibleCounts.delete(key);
    visibleCounts.set(key, visibleCount);

    while (visibleCounts.size > entryLimit) {
      const oldestKey = visibleCounts.keys().next().value as string | undefined;

      if (oldestKey === undefined) {
        return;
      }

      visibleCounts.delete(oldestKey);
    }
  }

  return {
    clear: () => visibleCounts.clear(),
    getEntryCount: () => visibleCounts.size,
    read,
    write,
  };
}

const incrementalVisibleItemsStateCache = createIncrementalVisibleItemsStateCache();

export function readIncrementalVisibleItemCount(key: string) {
  return incrementalVisibleItemsStateCache.read(key);
}

export function writeIncrementalVisibleItemCount(key: string, visibleCount: number) {
  incrementalVisibleItemsStateCache.write(key, visibleCount);
}

export function clearIncrementalVisibleItemsStateCache() {
  incrementalVisibleItemsStateCache.clear();
}
