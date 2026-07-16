import type {CatalogChangeEvent} from '@/app/router/catalogRouteCacheInvalidation';

export interface CatalogRefreshBatchResult {
  requiresFullRefresh: boolean;
  shelfIds: string[];
}

export function createCatalogRefreshBatch() {
  const shelfIds = new Set<string>();
  let requiresFullRefresh = false;

  return {
    add(change: CatalogChangeEvent | null) {
      if (change) {
        shelfIds.add(change.shelfId);
      } else {
        requiresFullRefresh = true;
      }
    },
    flush(): CatalogRefreshBatchResult {
      const result = {
        requiresFullRefresh,
        shelfIds: [...shelfIds],
      };
      requiresFullRefresh = false;
      shelfIds.clear();
      return result;
    },
  };
}
