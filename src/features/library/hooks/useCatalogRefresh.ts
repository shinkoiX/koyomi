import {useCallback, useEffect, useState} from 'react';

import {
  invalidateShelfCatalogRouteData,
  parseCatalogChangeEvent,
} from '@/app/router/catalogRouteCacheInvalidation';
import {toAuthenticatedEventSourceUrl} from '@/features/auth/models/authSession';
import {createCatalogRefreshBatch} from '@/features/library/models/catalogRefreshBatch';
import {clearReaderRoutePayloadCache} from '@/features/reader/models/readerRoutePayloadCache';
import {clearRouteDataCache} from '@/services/library/routeDataCache';

export function useCatalogRefresh() {
  const [refreshVersion, setRefreshVersion] = useState(0);
  const notifyCatalogDataChanged = useCallback(() => {
    setRefreshVersion((current) => current + 1);
  }, []);

  const refreshCatalogData = useCallback((
    options: {contentChanged?: boolean} = {},
  ) => {
    clearRouteDataCache();
    if (options.contentChanged) {
      clearReaderRoutePayloadCache();
    }
    notifyCatalogDataChanged();
  }, [notifyCatalogDataChanged]);

  const invalidateShelfCatalogData = useCallback((
    shelfIds: string | readonly string[],
    options: {contentChanged?: boolean} = {},
  ) => {
    const uniqueShelfIds = new Set(
      typeof shelfIds === 'string' ? [shelfIds] : shelfIds,
    );

    for (const shelfId of uniqueShelfIds) {
      invalidateShelfCatalogRouteData(shelfId);
    }
    if (options.contentChanged) {
      clearReaderRoutePayloadCache();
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
          refreshCatalogData({contentChanged: true});
          return;
        }

        for (const shelfId of result.shelfIds) {
          invalidateShelfCatalogRouteData(shelfId);
        }

        if (result.shelfIds.length > 0) {
          clearReaderRoutePayloadCache();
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
