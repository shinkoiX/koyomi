import type {Location} from 'react-router-dom';

import {appRoutes} from '@/app/router/paths';
import type {BookRouteState} from '@/app/router/routeNavigation';

export function ensureReaderHomeFallbackHistory(location: Location) {
  const currentPath = `${location.pathname}${location.search}${location.hash}`;
  const currentHistoryState = window.history.state;
  const currentIndex = getCurrentHistoryIndex(currentHistoryState);

  window.history.replaceState(
    {
      ...currentHistoryState,
      idx: currentIndex,
      usr: null,
    },
    '',
    appRoutes.home,
  );

  window.history.pushState(
    {
      ...currentHistoryState,
      idx: currentIndex + 1,
      usr: {
        backTo: appRoutes.home,
        closeTo: appRoutes.home,
        restoreProgress: true,
      } satisfies BookRouteState,
    },
    '',
    currentPath,
  );
}

function getCurrentHistoryIndex(historyState: unknown) {
  if (
    typeof historyState === 'object' &&
    historyState !== null &&
    'idx' in historyState &&
    typeof historyState.idx === 'number'
  ) {
    return historyState.idx;
  }

  return 0;
}
