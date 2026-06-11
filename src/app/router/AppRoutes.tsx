import {Route, Routes} from 'react-router-dom';

import {appRoutes} from '@/app/router/paths';
import {NotFoundRoute} from '@/app/router/RoutePanels';
import type {AppRoutesProps} from '@/app/router/routeTypes';
import BookRoute from '@/app/router/routes/BookRoute';
import BookshelfCollectionsRoute from '@/app/router/routes/BookshelfCollectionsRoute';
import FavoriteRoute from '@/app/router/routes/FavoriteRoute';
import {HomeRoute} from '@/app/router/routes/HomeRoute';
import LibraryRoute from '@/app/router/routes/LibraryRoute';
import ReaderRoute from '@/app/router/routes/ReaderRoute';
import SettingsRoute from '@/app/router/routes/SettingsRoute';
import ShelfCollectionRoute from '@/app/router/routes/ShelfCollectionRoute';
import ShelfRoute from '@/app/router/routes/ShelfRoute';

export function AppRoutes({
  activeScanShelfId,
  authSession,
  deletingBookId,
  isCreatingShelf,
  isDeletingShelf,
  isScanningShelves,
  isUpdatingShelf,
  onCreateShelf,
  onDeleteBook,
  onDeleteShelf,
  onAddFavoriteBook,
  onCatalogRefresh,
  onRemoveFavoriteBook,
  onScanShelf,
  onScanShelves,
  onSignOut,
  onUpdateShelf,
  pendingFavoriteBookIds,
  refreshVersion,
}: AppRoutesProps) {
  return (
    <Routes>
      <Route element={<HomeRoute refreshVersion={refreshVersion} />} path={appRoutes.home} />
      <Route element={<FavoriteRoute refreshVersion={refreshVersion} />} path={appRoutes.favorite} />
      <Route element={<BookshelfCollectionsRoute refreshVersion={refreshVersion} />} path={appRoutes.bookshelfCollections} />
      <Route element={<LibraryRoute refreshVersion={refreshVersion} />} path={appRoutes.library} />
      <Route
        element={
          <SettingsRoute
            activeScanShelfId={activeScanShelfId}
            authSession={authSession}
            isCreatingShelf={isCreatingShelf}
            isDeletingShelf={isDeletingShelf}
            isScanningShelves={isScanningShelves}
            isUpdatingShelf={isUpdatingShelf}
            onCreateShelf={onCreateShelf}
            onDeleteShelf={onDeleteShelf}
            onCatalogRefresh={onCatalogRefresh}
            onScanShelf={onScanShelf}
            onScanShelves={onScanShelves}
            onSignOut={onSignOut}
            onUpdateShelf={onUpdateShelf}
            refreshVersion={refreshVersion}
          />
        }
        path={appRoutes.settings}
      />
      <Route element={<ShelfRoute refreshVersion={refreshVersion} />} path="/shelf/:shelfId" />
      <Route element={<ShelfCollectionRoute refreshVersion={refreshVersion} />} path="/shelf/:shelfId/collection/:collectionId" />
      <Route
        element={(
          <BookRoute
            deletingBookId={deletingBookId}
            onAddFavoriteBook={onAddFavoriteBook}
            onDeleteBook={onDeleteBook}
            onRemoveFavoriteBook={onRemoveFavoriteBook}
            pendingFavoriteBookIds={pendingFavoriteBookIds}
            refreshVersion={refreshVersion}
          />
        )}
        path="/book/:bookId"
      />
      <Route element={<ReaderRoute refreshVersion={refreshVersion} />} path="/read/:bookId" />
      <Route element={<NotFoundRoute />} path="*" />
    </Routes>
  );
}
