import type {ShelfCollectionDetail} from '@/features/library/models/types';

export interface LibraryCollectionCache {
  clear(): void;
  get(shelfId: string, collectionId: string): ShelfCollectionDetail | null;
  set(shelfId: string, collectionId: string, detail: ShelfCollectionDetail): void;
}

export function createLibraryCollectionCache(): LibraryCollectionCache {
  const detailsByKey = new Map<string, ShelfCollectionDetail>();

  return {
    clear() {
      detailsByKey.clear();
    },
    get(shelfId, collectionId) {
      return detailsByKey.get(toCollectionKey(shelfId, collectionId)) ?? null;
    },
    set(shelfId, collectionId, detail) {
      detailsByKey.set(toCollectionKey(shelfId, collectionId), detail);
    },
  };
}

function toCollectionKey(shelfId: string, collectionId: string) {
  return `${shelfId}::${collectionId}`;
}
