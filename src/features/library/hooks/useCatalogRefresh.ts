import {useCallback, useEffect, useRef, useState} from 'react';

import {toAuthenticatedEventSourceUrl} from '@/features/auth/models/authSession';
import {clearRouteDataCache} from '@/services/library/routeDataCache';

export function useCatalogRefresh() {
  const refreshTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [refreshVersion, setRefreshVersion] = useState(0);

  const refreshCatalogData = useCallback(() => {
    clearRouteDataCache();
    setRefreshVersion((current) => current + 1);
  }, []);

  useEffect(() => {
    const eventSource = new EventSource(toAuthenticatedEventSourceUrl('/api/catalog/events'));
    const handleCatalogChanged = () => {
      if (refreshTimeoutRef.current) {
        clearTimeout(refreshTimeoutRef.current);
      }

      refreshTimeoutRef.current = setTimeout(() => {
        refreshTimeoutRef.current = null;
        refreshCatalogData();
      }, 150);
    };

    eventSource.addEventListener('catalog-changed', handleCatalogChanged);

    return () => {
      if (refreshTimeoutRef.current) {
        clearTimeout(refreshTimeoutRef.current);
      }
      eventSource.removeEventListener('catalog-changed', handleCatalogChanged);
      eventSource.close();
    };
  }, [refreshCatalogData]);

  return {refreshCatalogData, refreshVersion};
}
