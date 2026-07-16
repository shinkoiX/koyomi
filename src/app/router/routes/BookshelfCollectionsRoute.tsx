import {useLocation, useNavigate} from 'react-router-dom';

import {appRoutes} from '@/app/router/paths';
import {warmShelfRouteData} from '@/app/router/catalogRoutePreload';
import {ErrorPanel, LoadingPanel} from '@/app/router/RoutePanels';
import {getBackTarget, navigateWithBackTarget} from '@/app/router/routeNavigation';
import type {RefreshableRouteProps} from '@/app/router/routeTypes';
import {useHomeCatalogRouteData} from '@/app/router/useCatalogRouteData';
import {BookshelfCollectionsView} from '@/features/library/pages/BookshelfCollectionsView';

export default function BookshelfCollectionsRoute({refreshVersion}: RefreshableRouteProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const homeData = useHomeCatalogRouteData(refreshVersion);

  if (homeData.error && !homeData.data) {
    return <ErrorPanel message={homeData.error} onRetry={() => void homeData.retry()} />;
  }
  if (homeData.isLoading || !homeData.data) {
    return <LoadingPanel />;
  }

  return (
    <BookshelfCollectionsView
      onBack={() => navigate(getBackTarget(location.state, appRoutes.home))}
      onOpenCreateShelf={() => navigate(`${appRoutes.settings}?tab=shelves&create=1`)}
      onOpenShelf={(shelfId) => navigateWithBackTarget(navigate, appRoutes.shelf(shelfId), appRoutes.bookshelfCollections)}
      onPrefetchShelf={warmShelfRouteData}
      shelves={homeData.data.shelves}
    />
  );
}
