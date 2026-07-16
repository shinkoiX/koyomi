import {useCallback, useEffect, useState} from 'react';

import {
  invalidateShelfCatalogRouteData,
  parseCatalogChangeEvent,
} from '@/app/router/catalogRouteCacheInvalidation';
import {toAuthenticatedEventSourceUrl} from '@/features/auth/models/authSession';
import {createCatalogRefreshBatch} from '@/features/library/models/catalogRefreshBatch';
import {libraryGateway} from '@/services/library/libraryGateway';
import {clearRouteDataCache} from '@/services/library/routeDataCache';

export function useCatalogRefresh() {
  const [refreshVersion, setRefreshVersion] = useState(0);
  const notifyCatalogDataChanged = useCallback(() => {
    setRefreshVersion((current) => current + 1);
  }, []);

  const refreshCatalogData = useCallback(() => {
    clearRouteDataCache();
    libraryGateway.invalidateAllShelfCollectionDetails();
    notifyCatalogDataChanged();
  }, [notifyCatalogDataChanged]);

  const invalidateShelfCatalogData = useCallback((
    shelfIds: string | readonly string[],
  ) => {
    const uniqueShelfIds = new Set(
      typeof shelfIds === 'string' ? [shelfIds] : shelfIds,
    );

    for (const shelfId of uniqueShelfIds) {
      invalidateShelfCatalogRouteData(shelfId);
      libraryGateway.invalidateShelfCollectionDetails(shelfId);
    }
    notifyCatalogDataChanged();
  }, [notifyCatalogDataChanged]);

  useEffect(() => {
    const refreshBatch = createCatalogRefreshBatch();
    const eventSource = new EventSource(toAuthenticatedEventSourceUrl('/api/catalog/events'));
    let refreshTimeout: ReturnType<typeof setTimeout> | null = null;
    const handleCatalogChanged = (event: Event) => {
      const change = parseCatalogChangeEvent((event as MessageEvent<string>).data);
      refreshBatch.add(change);

      if (refreshTimeout) {
        clearTimeout(refreshTimeout);
      }

      refreshTimeout = setTimeout(() => {
        refreshTimeout = null;
        const result = refreshBatch.flush();

        if (result.requiresFullRefresh) {
          refreshCatalogData();
          return;
        }

        for (const shelfId of result.shelfIds) {
          invalidateShelfCatalogRouteData(shelfId);
          libraryGateway.invalidateShelfCollectionDetails(shelfId);
        }

        if (result.shelfIds.length > 0) {
          notifyCatalogDataChanged();
        }
      }, 150);
    };

    eventSource.addEventListener('catalog-changed', handleCatalogChanged);

    return () => {
      if (refreshTimeout) {
        clearTimeout(refreshTimeout);
      }
      refreshBatch.flush();
      eventSource.removeEventListener('catalog-changed', handleCatalogChanged);
      eventSource.close();
    };
  }, [notifyCatalogDataChanged, refreshCatalogData]);

  return {
    invalidateShelfCatalogData,
    notifyCatalogDataChanged,
    refreshCatalogData,
    refreshVersion,
  };
}
