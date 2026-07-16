import type {MangaReaderPayload} from '@/features/library/models/types';

export const mangaReaderPayloadCacheEntryLimit = 3;

export interface MangaReaderPayloadCache {
  clear: () => void;
  delete: (volumeId: string) => void;
  get: (volumeId: string) => MangaReaderPayload | null;
  getEntryCount: () => number;
  getVolumeIds: () => string[];
  retain: (volumeIds: Set<string>) => void;
  set: (payload: MangaReaderPayload) => void;
  toRecord: () => Record<string, MangaReaderPayload>;
}

export function createMangaReaderPayloadCache(
  entryLimit = mangaReaderPayloadCacheEntryLimit,
): MangaReaderPayloadCache {
  const entries = new Map<string, MangaReaderPayload>();

  function get(volumeId: string) {
    const payload = entries.get(volumeId);

    if (!payload) {
      return null;
    }

    entries.delete(volumeId);
    entries.set(volumeId, payload);
    return payload;
  }

  function set(payload: MangaReaderPayload) {
    entries.delete(payload.selectedVolumeId);
    entries.set(payload.selectedVolumeId, payload);
    trimToLimit();
  }

  function retain(volumeIds: Set<string>) {
    for (const volumeId of entries.keys()) {
      if (!volumeIds.has(volumeId)) {
        entries.delete(volumeId);
      }
    }
  }

  function trimToLimit() {
    while (entries.size > entryLimit) {
      const oldestVolumeId = entries.keys().next().value as string | undefined;

      if (oldestVolumeId === undefined) {
        return;
      }

      entries.delete(oldestVolumeId);
    }
  }

  return {
    clear: () => entries.clear(),
    delete: (volumeId) => entries.delete(volumeId),
    get,
    getEntryCount: () => entries.size,
    getVolumeIds: () => [...entries.keys()],
    retain,
    set,
    toRecord: () => Object.fromEntries(entries),
  };
}
