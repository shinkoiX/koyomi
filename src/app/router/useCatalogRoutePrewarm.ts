import {useEffect, useState} from 'react';

import {
  prefetchInitialCatalogRoute,
  prefetchPrimaryCatalogRoutes,
} from '@/app/router/catalogRoutePreload';
import {clearRouteScrollPositionCache} from '@/app/router/routeScrollPositionCache';
import {clearReaderRoutePayloadCache} from '@/features/reader/models/readerRoutePayloadCache';
import {clearIncrementalVisibleItemsStateCache} from '@/features/library/models/incrementalVisibleItemsState';
import {clearRouteDataCache} from '@/services/library/routeDataCache';

interface CatalogRoutePrewarmState {
  isReady: boolean;
  sessionKey: string | null;
}

export function useCatalogRoutePrewarm(
  sessionKey: string | null,
  initialPathname: string,
) {
  const [state, setState] = useState<CatalogRoutePrewarmState>({
    isReady: sessionKey === null,
    sessionKey: null,
  });

  useEffect(() => {
    clearRouteDataCache();
    clearRouteScrollPositionCache();
    clearReaderRoutePayloadCache();
    clearIncrementalVisibleItemsStateCache();

    if (!sessionKey) {
      setState({isReady: true, sessionKey: null});
      return;
    }

    let isCancelled = false;

    setState({isReady: false, sessionKey});
    void Promise.allSettled([
      prefetchPrimaryCatalogRoutes({
        warmCurrentReader: !initialPathname.startsWith('/read/'),
      }),
      prefetchInitialCatalogRoute(initialPathname),
    ]).then(() => {
      if (!isCancelled) {
        setState({isReady: true, sessionKey});
      }
    });

    return () => {
      isCancelled = true;
    };
  }, [sessionKey]);

  return sessionKey === null || (
    state.sessionKey === sessionKey &&
    state.isReady
  );
}
