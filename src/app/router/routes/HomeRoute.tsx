import {useEffect} from 'react';
import {useLocation, useNavigate} from 'react-router-dom';

import {markHomeUsable} from '@/app/performance/appPerformance';
import {appRoutes} from '@/app/router/paths';
import {
  warmBookRouteData,
  warmReaderRouteData,
  warmShelfRouteData,
} from '@/app/router/catalogRoutePreload';
import {ErrorPanel, LoadingPanel} from '@/app/router/RoutePanels';
import {navigateToBook, navigateWithBackTarget, type BookRouteState} from '@/app/router/routeNavigation';
import type {BookCardRouteProps} from '@/app/router/routeTypes';
import {isHomeRouteReadyForPostLoadWork} from '@/app/router/homeRoutePrefetchPolicy';
import {useHomeCatalogRouteData} from '@/app/router/useCatalogRouteData';
import {usePostHomeRoutePrefetch} from '@/app/router/usePostHomeRoutePrefetch';
import {HomeView} from '@/features/library/pages/HomeView';

export function HomeRoute({bookActions, refreshVersion}: BookCardRouteProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const homeData = useHomeCatalogRouteData(refreshVersion);
  const isHomeReady = isHomeRouteReadyForPostLoadWork({
    hasData: homeData.data !== null,
    hasError: homeData.error !== null,
    isLoading: homeData.isLoading,
    loadedRefreshVersion: homeData.loadedRefreshVersion,
    refreshVersion,
  });

  usePostHomeRoutePrefetch(
    isHomeReady,
    homeData.loadedRefreshVersion,
  );
  useEffect(() => {
    if (isHomeReady) {
      markHomeUsable();
    }
  }, [isHomeReady]);

  if (homeData.error && !homeData.data) {
    return <ErrorPanel message={homeData.error} onRetry={() => void homeData.retry()} />;
  }
  if (homeData.isLoading || !homeData.data) {
    return <LoadingPanel />;
  }

  return (
    <HomeView
      bookActions={bookActions}
      currentlyReading={homeData.data.currentlyReading}
      onContinueReading={(book) => navigate(appRoutes.reader(book.id), {
        state: {
          backTo: `${location.pathname}${location.search}`,
          closeTo: `${location.pathname}${location.search}`,
          restoreProgress: true,
          ...(book.lastReadChapterId ? {resumeChapterId: book.lastReadChapterId} : {}),
        } satisfies BookRouteState,
      })}
      onOpenBook={(book) => navigateToBook(navigate, book.id, location)}
      onOpenCreateShelf={() => navigate(`${appRoutes.settings}?tab=shelves&create=1`)}
      onOpenShelf={(shelfId) => navigate(appRoutes.shelf(shelfId))}
      onPrefetchBook={(book) => {
        warmBookRouteData(book.id);
        if ('lastReadChapterId' in book && book.lastReadChapterId) {
          warmReaderRouteData(book);
        }
      }}
      onPrefetchShelf={warmShelfRouteData}
      onViewAllShelves={() =>
        navigateWithBackTarget(navigate, appRoutes.bookshelfCollections, `${location.pathname}${location.search}`)
      }
      recentlyAdded={homeData.data.recentlyAdded}
      recentlyReading={homeData.data.recentlyReading}
      shelves={homeData.data.shelves}
    />
  );
}
