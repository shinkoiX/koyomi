import {useState} from 'react';
import {Route, Routes, useLocation, useNavigate, useParams} from 'react-router-dom';

import {appRoutes} from '@/app/router/paths';
import {toCatalogShelfCard} from '@/app/router/catalogRouteMapping';
import {getBackTarget, navigateToBook, navigateWithBackTarget, type BookRouteState} from '@/app/router/routeNavigation';
import {useReaderRouteViewModel} from '@/app/router/useReaderRouteViewModel';
import {useShelfCollectionRouteViewModel} from '@/app/router/useShelfCollectionRouteViewModel';
import {messages} from '@/i18n';
import {
  findBookById,
  getAllCollections,
  getAllFavoriteBooks,
  getAllStandaloneBooks,
  findShelfById,
  getShelfBookCount,
  getShelfCollections,
  getShelfStandaloneBooks,
  isFavoriteBook,
} from '@/features/library/models/catalogSelectors';
import {useBookChapters} from '@/features/library/hooks/useBookChapters';
import {BookshelfCollectionsView} from '@/features/library/pages/BookshelfCollectionsView';
import {BookDetailView} from '@/features/library/pages/BookDetailView';
import {FavoriteView} from '@/features/library/pages/FavoriteView';
import {HomeView} from '@/features/library/pages/HomeView';
import {LibraryView} from '@/features/library/pages/LibraryView';
import {ShelfCollectionDetailView} from '@/features/library/pages/ShelfCollectionDetailView';
import {ShelfDetailView} from '@/features/library/pages/ShelfDetailView';
import {SettingsView} from '@/features/settings/pages/SettingsView';
import type {AuthSession} from '@/features/auth/models/authSession';
import type {
  CreateShelfRequest,
  LibraryCatalog,
  SelectableBook,
  ScanShelfResult,
  UpdateShelfRequest,
} from '@/features/library/models/types';
import {ReaderOverlay} from '@/features/reader/components/ReaderOverlay';
import {themeClasses} from '@/theme/tokens';

interface AppRoutesProps {
  activeScanShelfId: string | null;
  authSession: AuthSession;
  catalog: LibraryCatalog;
  deletingBookId: string | null;
  isCreatingShelf: boolean;
  isDeletingShelf: boolean;
  isScanningShelves: boolean;
  isUpdatingShelf: boolean;
  onCreateShelf: (input: CreateShelfRequest) => Promise<void>;
  onDeleteBook: (bookId: string, options: {deleteSourceFiles: boolean}) => Promise<void>;
  onDeleteShelf: (shelfId: string) => Promise<void>;
  onAddFavoriteBook: (bookId: string) => Promise<void>;
  onCatalogRefresh: () => Promise<void>;
  onRemoveFavoriteBook: (bookId: string) => Promise<void>;
  onScanShelf: (shelfId: string) => Promise<ScanShelfResult>;
  onScanShelves: (shelfIds: string[]) => Promise<ScanShelfResult[]>;
  onSignOut: () => void;
  onUpdateShelf: (shelfId: string, input: UpdateShelfRequest) => Promise<void>;
  pendingFavoriteBookIds: ReadonlySet<string>;
}

interface CatalogRouteProps {
  catalog: LibraryCatalog;
}

interface BookRouteProps extends CatalogRouteProps {
  deletingBookId: string | null;
  onAddFavoriteBook: (bookId: string) => Promise<void>;
  onDeleteBook: (bookId: string, options: {deleteSourceFiles: boolean}) => Promise<void>;
  onRemoveFavoriteBook: (bookId: string) => Promise<void>;
  pendingFavoriteBookIds: ReadonlySet<string>;
}

export function AppRoutes({
  activeScanShelfId,
  authSession,
  catalog,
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
}: AppRoutesProps) {
  return (
    <Routes>
      <Route element={<HomeRoute catalog={catalog} />} path={appRoutes.home} />
      <Route element={<FavoriteRoute catalog={catalog} />} path={appRoutes.favorite} />
      <Route element={<BookshelfCollectionsRoute catalog={catalog} />} path={appRoutes.bookshelfCollections} />
      <Route element={<LibraryRoute catalog={catalog} />} path={appRoutes.library} />
      <Route
        element={
          <SettingsView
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
            shelfBooksByShelfId={catalog.shelfBooksByShelfId}
            shelfCollectionsByShelfId={catalog.shelfCollectionsByShelfId}
            shelfStandaloneBooksByShelfId={catalog.shelfStandaloneBooksByShelfId}
            shelves={catalog.shelves}
          />
        }
        path={appRoutes.settings}
      />
      <Route element={<ShelfRoute catalog={catalog} />} path="/shelf/:shelfId" />
      <Route element={<ShelfCollectionRoute catalog={catalog} />} path="/shelf/:shelfId/collection/:collectionId" />
      <Route
        element={(
          <BookRoute
            catalog={catalog}
            deletingBookId={deletingBookId}
            onAddFavoriteBook={onAddFavoriteBook}
            onDeleteBook={onDeleteBook}
            onRemoveFavoriteBook={onRemoveFavoriteBook}
            pendingFavoriteBookIds={pendingFavoriteBookIds}
          />
        )}
        path="/book/:bookId"
      />
      <Route element={<ReaderRoute catalog={catalog} />} path="/read/:bookId" />
      <Route element={<NotFoundRoute />} path="*" />
    </Routes>
  );
}

function HomeRoute({catalog}: CatalogRouteProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const shelves = catalog.shelves.map((shelf) => toCatalogShelfCard(catalog, shelf.id));

  return (
    <HomeView
      currentlyReading={catalog.currentlyReading}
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
      recentlyAdded={catalog.recentlyAdded}
      recentlyReading={catalog.recentlyReading}
      shelves={shelves}
    />
  );
}

function BookshelfCollectionsRoute({catalog}: CatalogRouteProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const shelves = catalog.shelves.map((shelf) => toCatalogShelfCard(catalog, shelf.id));

  return (
    <BookshelfCollectionsView
      onBack={() => navigate(getBackTarget(location.state, appRoutes.home))}
      onOpenCreateShelf={() => navigate(`${appRoutes.settings}?tab=shelves&create=1`)}
      onOpenShelf={(shelfId) => navigateWithBackTarget(navigate, appRoutes.shelf(shelfId), appRoutes.bookshelfCollections)}
      shelves={shelves}
    />
  );
}

function LibraryRoute({catalog}: CatalogRouteProps) {
  const location = useLocation();
  const navigate = useNavigate();

  return (
    <LibraryView
      books={getAllStandaloneBooks(catalog)}
      collections={getAllCollections(catalog)}
      onOpenBook={(bookId) => navigateToBook(navigate, bookId, location)}
      onOpenCollection={(shelfId, collectionId) =>
        navigateWithBackTarget(navigate, appRoutes.shelfCollection(shelfId, collectionId), appRoutes.library)
      }
      onOpenCreateShelf={() => navigate(`${appRoutes.settings}?tab=shelves&create=1`)}
    />
  );
}

function FavoriteRoute({catalog}: CatalogRouteProps) {
  const location = useLocation();
  const navigate = useNavigate();

  return (
    <FavoriteView
      books={getAllFavoriteBooks(catalog)}
      onOpenBook={(bookId) => navigateToBook(navigate, bookId, location)}
      onOpenLibrary={() => navigate(appRoutes.library)}
    />
  );
}

function ShelfRoute({catalog}: CatalogRouteProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const {shelfId = ''} = useParams();
  const shelf = findShelfById(catalog, shelfId);

  if (!shelf) {
    return <NotFoundRoute />;
  }

  return (
    <ShelfDetailView
      collections={getShelfCollections(catalog, shelfId)}
      onBack={() => navigate(getBackTarget(location.state, appRoutes.home))}
      onOpenBook={(book) => navigateToBook(navigate, book.id, location)}
      onOpenCollection={(collection) =>
        navigateWithBackTarget(
          navigate,
          appRoutes.shelfCollection(shelfId, collection.id),
          `${location.pathname}${location.search}`,
        )
      }
      shelf={shelf}
      standaloneBooks={getShelfStandaloneBooks(catalog, shelfId)}
      totalBookCount={getShelfBookCount(catalog, shelfId)}
    />
  );
}

function ShelfCollectionRoute({catalog}: CatalogRouteProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const {collectionId = '', shelfId = ''} = useParams();
  const shelf = findShelfById(catalog, shelfId);
  const collectionViewModel = useShelfCollectionRouteViewModel({
    collectionId,
    isShelfAvailable: shelf !== undefined,
    shelfId,
  });

  if (!shelf || collectionViewModel.isNotFound) {
    return <NotFoundRoute />;
  }

  if (collectionViewModel.isLoading) {
    return (
      <div className={`rounded-2xl p-10 text-center ${themeClasses.panel}`}>
        <p className={themeClasses.textSecondary}>{messages.common.loading}</p>
      </div>
    );
  }

  if (collectionViewModel.error || !collectionViewModel.collection) {
    return (
      <div className={`space-y-4 rounded-2xl p-10 text-center ${themeClasses.panel}`}>
        <p className={themeClasses.textSecondary}>{collectionViewModel.error ?? messages.common.notFound}</p>
        <div className="flex justify-center gap-3">
          <button
            className={`rounded-full px-6 py-3 text-sm font-semibold ${themeClasses.secondaryButton}`}
            onClick={() => navigate(getBackTarget(location.state, appRoutes.shelf(shelf.id)))}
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

  return (
    <ShelfCollectionDetailView
      collection={collectionViewModel.collection}
      onBack={() => navigate(getBackTarget(location.state, appRoutes.shelf(shelf.id)))}
      onOpenBook={(book) => navigateToBook(navigate, book.id, location)}
      shelf={shelf}
    />
  );
}

function BookRoute({
  catalog,
  deletingBookId,
  onAddFavoriteBook,
  onDeleteBook,
  onRemoveFavoriteBook,
  pendingFavoriteBookIds,
}: BookRouteProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const {bookId = ''} = useParams();
  const book = findBookById(catalog, bookId);
  const backTo = getBackTarget(location.state, appRoutes.home);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const bookChapters = useBookChapters({
    bookId,
    enabled: Boolean(book),
  });

  if (!book) {
    return <NotFoundRoute />;
  }

  const isFavorite = isFavoriteBook(catalog, book.id);
  const handleToggleFavorite = () => {
    void (isFavorite ? onRemoveFavoriteBook(book.id) : onAddFavoriteBook(book.id));
  };
  const handleDeleteBook = async (options: {deleteSourceFiles: boolean}) => {
    try {
      setDeleteError(null);
      await onDeleteBook(book.id, options);
      navigate(backTo, {replace: true});
    } catch (error) {
      setDeleteError(getRouteErrorMessage(error, messages.book.deleteFailed));
    }
  };

  return (
    <BookDetailView
      book={book}
      chapterError={bookChapters.error}
      chapters={bookChapters.chapters}
      deleteError={deleteError}
      isChapterLoading={bookChapters.isLoading}
      isDeletingBook={deletingBookId === book.id}
      isFavoritePending={pendingFavoriteBookIds.has(book.id)}
      onBack={() => navigate(backTo, {replace: true})}
      isFavorite={isFavorite}
      onDeleteBook={handleDeleteBook}
      onRetryChapters={bookChapters.retry}
      onSelectChapter={(chapterId) =>
        navigate(appRoutes.reader(book.id), {
          state: {
            backTo,
            initialChapterId: chapterId,
          } satisfies BookRouteState,
        })}
      onStartReading={() =>
        navigate(appRoutes.reader(book.id), {
          state: {
            backTo,
            restoreProgress: hasReadingProgress(book),
          } satisfies BookRouteState,
        })}
      onToggleFavorite={handleToggleFavorite}
    />
  );
}

function ReaderRoute({catalog}: CatalogRouteProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const {bookId = ''} = useParams();
  const backTo = getBackTarget(location.state, appRoutes.home);
  const closeTo = getCloseTarget(location.state);
  const {book, readerOverlayProps} = useReaderRouteViewModel({
    backTo,
    bookId,
    closeTo,
    catalog,
    initialChapterId: getInitialChapterId(location.state),
    navigate,
    restoreProgress: getRestoreProgress(location.state),
  });

  if (!book) {
    return <NotFoundRoute />;
  }

  return <ReaderOverlay {...readerOverlayProps} />;
}

function getInitialChapterId(state: unknown) {
  if (
    typeof state === 'object' &&
    state !== null &&
    'initialChapterId' in state &&
    typeof state.initialChapterId === 'string' &&
    state.initialChapterId
  ) {
    return state.initialChapterId;
  }

  return null;
}

function getRestoreProgress(state: unknown) {
  return (
    typeof state === 'object' &&
    state !== null &&
    'restoreProgress' in state &&
    state.restoreProgress === true
  );
}

function getCloseTarget(state: unknown) {
  if (
    typeof state === 'object' &&
    state !== null &&
    'closeTo' in state &&
    typeof state.closeTo === 'string' &&
    state.closeTo
  ) {
    return state.closeTo;
  }

  return null;
}

function hasReadingProgress(book: SelectableBook) {
  return 'progress' in book && typeof book.progress === 'number' && book.progress > 0;
}

function getRouteErrorMessage(error: unknown, fallbackMessage: string) {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  return fallbackMessage;
}

function NotFoundRoute() {
  return (
    <div className={`rounded-2xl p-10 text-center ${themeClasses.panel}`}>
      <h1 className="text-2xl font-bold text-fg-primary">404</h1>
      <p className={`mt-3 ${themeClasses.textSecondary}`}>{messages.common.notFound}</p>
    </div>
  );
}
