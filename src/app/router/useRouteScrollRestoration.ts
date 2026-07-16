import {useLayoutEffect} from 'react';

import {
  getRouteScrollPosition,
  setRouteScrollPosition,
} from '@/app/router/routeScrollPositionCache';

export function useRouteScrollRestoration(routeKey: string) {
  useLayoutEffect(() => {
    const previousScrollRestoration = window.history.scrollRestoration;
    const scrollTop = getRouteScrollPosition(routeKey) ?? 0;

    window.history.scrollRestoration = 'manual';
    window.scrollTo({left: 0, top: scrollTop});
    document.scrollingElement?.scrollTo({left: 0, top: scrollTop});

    return () => {
      setRouteScrollPosition(
        routeKey,
        document.scrollingElement?.scrollTop ?? window.scrollY,
      );
      window.history.scrollRestoration = previousScrollRestoration;
    };
  }, [routeKey]);
}
