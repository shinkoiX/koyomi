import {useCallback, useEffect, useState} from 'react';

import {
  invalidateShelfCatalogRouteData,
  parseCatalogChangeEvent,
} from '@/app/router/catalogRouteCacheInvalidation';
import {toAuthenticatedEventSourceUrl} from '@/features/auth/models/authSession';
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
    const pendingShelfIds = new Set<string>();
    const eventSource = new EventSource(toAuthenticatedEventSourceUrl('/api/catalog/events'));
    let refreshTimeout: ReturnType<typeof setTimeout> | null = null;
    let shouldFullyRefresh = false;
    const handleCatalogChanged = (event: Event) => {
      const change = parseCatalogChangeEvent((event as MessageEvent<string>).data);

      if (change) {
        pendingShelfIds.add(change.shelfId);
      } else {
        shouldFullyRefresh = true;
      }

      if (refreshTimeout) {
        clearTimeout(refreshTimeout);
      }

      refreshTimeout = setTimeout(() => {
        refreshTimeout = null;
        const shelfIds = [...pendingShelfIds];
        pendingShelfIds.clear();

        if (shouldFullyRefresh) {
          shouldFullyRefresh = false;
          refreshCatalogData();
          return;
        }

        for (const shelfId of shelfIds) {
          invalidateShelfCatalogRouteData(shelfId);
          libraryGateway.invalidateShelfCollectionDetails(shelfId);
        }

        if (shelfIds.length > 0) {
          notifyCatalogDataChanged();
        }
      }, 150);
    };

    eventSource.addEventListener('catalog-changed', handleCatalogChanged);

    return () => {
      if (refreshTimeout) {
        clearTimeout(refreshTimeout);
      }
      pendingShelfIds.clear();
      shouldFullyRefresh = false;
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
