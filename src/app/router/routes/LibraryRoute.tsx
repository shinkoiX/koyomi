import {useLocation, useNavigate} from 'react-router-dom';

import {appRoutes} from '@/app/router/paths';
import {
  warmBookRouteData,
  warmShelfCollectionRouteData,
} from '@/app/router/catalogRoutePreload';
import {ErrorPanel, LoadingPanel} from '@/app/router/RoutePanels';
import {navigateToBook, navigateWithBackTarget} from '@/app/router/routeNavigation';
import type {BookCardRouteProps} from '@/app/router/routeTypes';
import {useLibraryCatalogRouteData} from '@/app/router/useCatalogRouteData';
import {LibraryView} from '@/features/library/pages/LibraryView';

export default function LibraryRoute({bookActions, refreshVersion}: BookCardRouteProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const libraryData = useLibraryCatalogRouteData(refreshVersion);
  const collections = libraryData.items
    .filter((item) => item.type === 'collection')
    .map((item) => item.collection);
  const books = libraryData.items
    .filter((item) => item.type === 'book')
    .map((item) => item.book);

  if (libraryData.isInitialLoading) {
    return <LoadingPanel />;
  }
  if (libraryData.error && libraryData.items.length === 0) {
    return <ErrorPanel message={libraryData.error} onRetry={() => void libraryData.retry()} />;
  }

  return (
    <LibraryView
      bookActions={bookActions}
      books={books}
      collections={collections}
      hasMore={libraryData.hasMore}
      isLoadingMore={libraryData.isLoadingMore}
      onLoadMore={libraryData.loadMore}
      onOpenBook={(bookId) => navigateToBook(navigate, bookId, location)}
      onOpenCollection={(shelfId, collectionId) =>
        navigateWithBackTarget(navigate, appRoutes.shelfCollection(shelfId, collectionId), appRoutes.library)
      }
      onOpenCreateShelf={() => navigate(`${appRoutes.settings}?tab=shelves&create=1`)}
      onPrefetchBook={warmBookRouteData}
      onPrefetchCollection={warmShelfCollectionRouteData}
    />
  );
}
