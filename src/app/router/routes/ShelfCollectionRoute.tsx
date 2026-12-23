import {useLocation, useNavigate, useParams} from 'react-router-dom';

import {mangaCollectionId} from '@shared/library/bookNavigation.js';
import {appRoutes} from '@/app/router/paths';
import {warmBookRouteData} from '@/app/router/catalogRoutePreload';
import {ErrorPanel, LoadingPanel, NotFoundRoute} from '@/app/router/RoutePanels';
import {getBackTarget, navigateToBook, type BookRouteState} from '@/app/router/routeNavigation';
import type {BookRouteProps} from '@/app/router/routeTypes';
import {useShelfCatalogRouteData} from '@/app/router/useCatalogRouteData';
import {useShelfCollectionRouteViewModel} from '@/app/router/useShelfCollectionRouteViewModel';
import {MangaSeriesGrid} from '@/features/library/components/MangaSeriesGrid';
import {ShelfCollectionDetailView} from '@/features/library/pages/ShelfCollectionDetailView';
import {messages} from '@/i18n';
import {themeClasses} from '@/theme/tokens';

export default function ShelfCollectionRoute({bookActions, mangaVolumeActions, refreshVersion}: BookRouteProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const {collectionId = '', shelfId = ''} = useParams();
  const shelfData = useShelfCatalogRouteData(shelfId, refreshVersion);
  const collectionViewModel = useShelfCollectionRouteViewModel({
    collectionId,
    isShelfAvailable: Boolean(shelfData.data?.shelf),
    refreshVersion,
    shelfId,
  });

  if (shelfData.error && !shelfData.data) {
    return <ErrorPanel message={shelfData.error} onRetry={() => void shelfData.retry()} />;
  }
  if (shelfData.isLoading || !shelfData.data || collectionViewModel.isLoading) {
    return <LoadingPanel />;
  }

  if (collectionViewModel.isNotFound) {
    return <NotFoundRoute />;
  }
  if (collectionViewModel.error && !collectionViewModel.collection) {
    return (
      <div className={`space-y-4 rounded-2xl p-10 text-center ${themeClasses.panel}`}>
        <p className={themeClasses.textSecondary}>{collectionViewModel.error ?? messages.common.notFound}</p>
        <div className="flex justify-center gap-3">
          <button
            className={`rounded-full px-6 py-3 text-sm font-semibold ${themeClasses.secondaryButton}`}
            onClick={() => navigate(getBackTarget(location.state, appRoutes.shelf(shelfData.data.shelf.id)))}
            type="button"
          >
            {messages.shelf.backToShelf}
          </button>
          <button
            className={`rounded-full px-6 py-3 text-sm font-semibold ${themeClasses.primaryButton}`}
            onClick={collectionViewModel.retry}
            type="button"
          >
            {messages.common.retry}
          </button>
        </div>
      </div>
    );
  }

  const collection = collectionViewModel.collection;
  const parent = collection.books[0];
  const mangaSeries = parent?.bookType === 'Manga' && mangaCollectionId(parent.id) === collection.id;

  return (
    <ShelfCollectionDetailView
      bookActions={bookActions}
      collection={collection}
      onBack={() => navigate(getBackTarget(location.state, appRoutes.shelf(shelfData.data.shelf.id)))}
      onOpenBook={(book) => navigateToBook(navigate, book.id, location)}
      onPrefetchBook={(book) => warmBookRouteData(book.id)}
      shelf={shelfData.data.shelf}
    >
      {mangaSeries && (
        <MangaSeriesGrid
          bookId={parent.id}
          seriesTitle={parent.title}
          mutations={mangaVolumeActions}
          onSelect={(volumeId) => navigate(appRoutes.bookVolume(parent.id, volumeId), {
            state: {backTo: location.pathname + location.search, fromSeries: true} satisfies BookRouteState,
          })}
          refreshVersion={refreshVersion}
        />
      )}
    </ShelfCollectionDetailView>
  );
}
