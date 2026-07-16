import {useLocation, useNavigate} from 'react-router-dom';

import {appRoutes} from '@/app/router/paths';
import {warmBookRouteData} from '@/app/router/catalogRoutePreload';
import {ErrorPanel, LoadingPanel} from '@/app/router/RoutePanels';
import {navigateToBook} from '@/app/router/routeNavigation';
import type {BookCardRouteProps} from '@/app/router/routeTypes';
import {useFavoriteCatalogRouteData} from '@/app/router/useCatalogRouteData';
import {FavoriteView} from '@/features/library/pages/FavoriteView';

export default function FavoriteRoute({bookActions, refreshVersion}: BookCardRouteProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const favoriteData = useFavoriteCatalogRouteData(refreshVersion);

  if (favoriteData.isInitialLoading) {
    return <LoadingPanel />;
  }
  if (favoriteData.error && favoriteData.items.length === 0) {
    return <ErrorPanel message={favoriteData.error} onRetry={() => void favoriteData.retry()} />;
  }

  return (
    <FavoriteView
      bookActions={bookActions}
      books={favoriteData.items}
      hasMore={favoriteData.hasMore}
      isLoadingMore={favoriteData.isLoadingMore}
      onLoadMore={favoriteData.loadMore}
      onOpenBook={(bookId) => navigateToBook(navigate, bookId, location)}
      onOpenLibrary={() => navigate(appRoutes.library)}
      onPrefetchBook={warmBookRouteData}
    />
  );
}
