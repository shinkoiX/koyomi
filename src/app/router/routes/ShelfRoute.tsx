import {useLocation, useNavigate, useParams} from 'react-router-dom';

import {appRoutes} from '@/app/router/paths';
import {
  warmBookRouteData,
  warmShelfCollectionRouteData,
} from '@/app/router/catalogRoutePreload';
import {ErrorPanel, LoadingPanel} from '@/app/router/RoutePanels';
import {getBackTarget, navigateToBook, navigateWithBackTarget} from '@/app/router/routeNavigation';
import type {BookCardRouteProps} from '@/app/router/routeTypes';
import {useShelfCatalogRouteData} from '@/app/router/useCatalogRouteData';
import {ShelfDetailView} from '@/features/library/pages/ShelfDetailView';

export default function ShelfRoute({bookActions, refreshVersion}: BookCardRouteProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const {shelfId = ''} = useParams();
  const shelfData = useShelfCatalogRouteData(shelfId, refreshVersion);

  if (shelfData.error && !shelfData.data) {
    return <ErrorPanel message={shelfData.error} onRetry={() => void shelfData.retry()} />;
  }
  if (shelfData.isLoading || !shelfData.data) {
    return <LoadingPanel />;
  }

  return (
    <ShelfDetailView
      bookActions={bookActions}
      collections={shelfData.data.collections}
      hasMoreBooks={shelfData.hasMoreBooks}
      isLoadingMore={shelfData.isLoadingMore}
      onBack={() => navigate(getBackTarget(location.state, appRoutes.home))}
      onLoadMoreBooks={shelfData.loadMore}
      onOpenBook={(book) => navigateToBook(navigate, book.id, location)}
      onOpenCollection={(collection) =>
        navigateWithBackTarget(
          navigate,
          appRoutes.shelfCollection(shelfId, collection.id),
          `${location.pathname}${location.search}`,
        )
      }
      onPrefetchBook={(book) => warmBookRouteData(book.id)}
      onPrefetchCollection={(collection) => (
        warmShelfCollectionRouteData(shelfId, collection.id)
      )}
      shelf={shelfData.data.shelf}
      standaloneBooks={shelfData.books}
      totalBookCount={shelfData.data.totalBookCount}
    />
  );
}
