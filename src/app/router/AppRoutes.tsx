import {lazy, Suspense} from 'react';

import {Route, Routes} from 'react-router-dom';

import {appRoutes} from '@/app/router/paths';
import {LoadingPanel, NotFoundRoute} from '@/app/router/RoutePanels';
import type {AppRoutesProps} from '@/app/router/routeTypes';
import BookRoute from '@/app/router/routes/BookRoute';
import BookshelfCollectionsRoute from '@/app/router/routes/BookshelfCollectionsRoute';
import FavoriteRoute from '@/app/router/routes/FavoriteRoute';
import {HomeRoute} from '@/app/router/routes/HomeRoute';
import LibraryRoute from '@/app/router/routes/LibraryRoute';
import SettingsRoute from '@/app/router/routes/SettingsRoute';
import ShelfCollectionRoute from '@/app/router/routes/ShelfCollectionRoute';
import ShelfRoute from '@/app/router/routes/ShelfRoute';
import {BookSelectionBar} from '@/features/library/components/BookSelectionBar';
import type {LibraryBook} from '@/features/library/models/types';
import {libraryGateway} from '@/services/library/libraryGateway';

const TemporaryEpubRoute = lazy(() => import('@/app/router/routes/TemporaryEpubRoute'));
const TemporaryEpubReaderRoute = lazy(() => import('@/app/router/routes/TemporaryEpubReaderRoute'));
const ReaderRoute = lazy(() => import('@/app/router/routes/ReaderRoute'));

export function AppRoutes({
  activeScanShelfId,
  authSession,
  deletingBookId,
  isCreatingShelf,
  isDeletingShelf,
  isScanningShelves,
  isUpdatingShelf,
  onCreateShelf,
  onClearBookCompleted,
  onClearMangaVolumesCompleted,
  onDeleteBook,
  onDeleteShelf,
  onAddFavoriteBook,
  onCatalogRefresh,
  onMarkBookCompleted,
  onMarkMangaVolumesCompleted,
  onRemoveFavoriteBook,
  onScanShelf,
  onScanShelves,
  onSignOut,
  onUpdateShelf,
  pendingCompletedBookIds,
  pendingFavoriteBookIds,
  pendingMangaVolumeBookIds,
  refreshVersion,
}: AppRoutesProps) {
  const bookActions = {
    deletingBookId,
    onDeleteBook,
    onDownloadBook: libraryGateway.downloadBook,
    onToggleCompleted: (book: LibraryBook) =>
      book.isCompleted ? onClearBookCompleted(book.id) : onMarkBookCompleted(book.id),
    onToggleFavorite: (book: LibraryBook) =>
      book.isFavorite ? onRemoveFavoriteBook(book.id) : onAddFavoriteBook(book.id),
    pendingCompletedBookIds,
    pendingFavoriteBookIds,
  };
  const mangaVolumeActions = {
    onClearCompleted: onClearMangaVolumesCompleted,
    onDownload: libraryGateway.downloadMangaVolume,
    onMarkCompleted: onMarkMangaVolumesCompleted,
    pendingBookIds: pendingMangaVolumeBookIds,
  };

  return (
    <>
      <Routes>
        <Route element={<HomeRoute bookActions={bookActions} refreshVersion={refreshVersion} />} path={appRoutes.home} />
        <Route element={<FavoriteRoute bookActions={bookActions} refreshVersion={refreshVersion} />} path={appRoutes.favorite} />
        <Route element={<BookshelfCollectionsRoute refreshVersion={refreshVersion} />} path={appRoutes.bookshelfCollections} />
        <Route element={<LibraryRoute bookActions={bookActions} refreshVersion={refreshVersion} />} path={appRoutes.library} />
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
        <Route element={<ShelfRoute bookActions={bookActions} refreshVersion={refreshVersion} />} path="/shelf/:shelfId" />
        <Route element={<ShelfCollectionRoute bookActions={bookActions} mangaVolumeActions={mangaVolumeActions} refreshVersion={refreshVersion} />} path="/shelf/:shelfId/collection/:collectionId" />
        <Route
          element={(
            <BookRoute
              bookActions={bookActions}
              mangaVolumeActions={mangaVolumeActions}
              refreshVersion={refreshVersion}
            />
          )}
          path="/book/:bookId"
        />
        <Route
          element={(
            <Suspense fallback={<LoadingPanel />}>
              <TemporaryEpubRoute />
            </Suspense>
          )}
          path={appRoutes.temporaryEpubs}
        />
        <Route
          element={(
            <Suspense fallback={<LoadingPanel />}>
              <TemporaryEpubReaderRoute />
            </Suspense>
          )}
          path="/read/temporary/:documentId"
        />
        <Route
          element={(
            <Suspense fallback={<LoadingPanel />}>
              <ReaderRoute refreshVersion={refreshVersion} />
            </Suspense>
          )}
          path="/read/:bookId"
        />
        <Route element={<NotFoundRoute />} path="*" />
      </Routes>
      <BookSelectionBar actions={bookActions} />
    </>
  );
}
