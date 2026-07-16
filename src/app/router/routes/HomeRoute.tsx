import {useLocation, useNavigate} from 'react-router-dom';

import {appRoutes} from '@/app/router/paths';
import {ErrorPanel, LoadingPanel} from '@/app/router/RoutePanels';
import {navigateToBook, navigateWithBackTarget, type BookRouteState} from '@/app/router/routeNavigation';
import type {RefreshableRouteProps} from '@/app/router/routeTypes';
import {useHomeCatalogRouteData} from '@/app/router/useCatalogRouteData';
import {usePostHomeRoutePrefetch} from '@/app/router/usePostHomeRoutePrefetch';
import {HomeView} from '@/features/library/pages/HomeView';

export function HomeRoute({refreshVersion}: RefreshableRouteProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const homeData = useHomeCatalogRouteData(refreshVersion);

  usePostHomeRoutePrefetch(
    homeData.data !== null
      && homeData.loadedRefreshVersion === refreshVersion
      && !homeData.isLoading
      && homeData.error === null,
    homeData.loadedRefreshVersion,
  );

  if (homeData.error && !homeData.data) {
    return <ErrorPanel message={homeData.error} onRetry={() => void homeData.retry()} />;
  }
  if (homeData.isLoading || !homeData.data) {
    return <LoadingPanel />;
  }

  return (
    <HomeView
      currentlyReading={homeData.data.currentlyReading}
      onContinueReading={(book) => navigate(appRoutes.reader(book.id), {
        state: {
          backTo: `${location.pathname}${location.search}`,
          closeTo: `${location.pathname}${location.search}`,
          restoreProgress: true,
        } satisfies BookRouteState,
      })}
      onOpenBook={(book) => navigateToBook(navigate, book.id, location)}
      onOpenCreateShelf={() => navigate(`${appRoutes.settings}?tab=shelves&create=1`)}
      onOpenShelf={(shelfId) => navigate(appRoutes.shelf(shelfId))}
      onViewAllShelves={() =>
        navigateWithBackTarget(navigate, appRoutes.bookshelfCollections, `${location.pathname}${location.search}`)
      }
      recentlyAdded={homeData.data.recentlyAdded}
      recentlyReading={homeData.data.recentlyReading}
      shelves={homeData.data.shelves}
    />
  );
}
