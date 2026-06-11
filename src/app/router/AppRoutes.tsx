import {useState} from 'react';
import {Route, Routes, useLocation, useNavigate, useParams} from 'react-router-dom';

import {appRoutes} from '@/app/router/paths';
import {ErrorPanel, LoadingPanel, NotFoundRoute} from '@/app/router/RoutePanels';
import {getBackTarget, navigateToBook, navigateWithBackTarget, type BookRouteState} from '@/app/router/routeNavigation';
import {
  getCloseTarget,
  getInitialChapterId,
  getRestoreProgress,
  getRouteErrorMessage,
  hasReadingProgress,
} from '@/app/router/routeStateHelpers';
import {
  useBookDetailRouteData,
  useFavoriteCatalogRouteData,
  useHomeCatalogRouteData,
  useLibraryCatalogRouteData,
  useSettingsShelvesRouteData,
  useShelfCatalogRouteData,
} from '@/app/router/useCatalogRouteData';
import {useReaderRouteViewModel} from '@/app/router/useReaderRouteViewModel';
import {useShelfCollectionRouteViewModel} from '@/app/router/useShelfCollectionRouteViewModel';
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
  LibraryBook,
  ScanShelfResult,
  UpdateShelfRequest,
} from '@/features/library/models/types';
import {ReaderOverlay} from '@/features/reader/components/ReaderOverlay';
import {messages} from '@/i18n';
import {themeClasses} from '@/theme/tokens';

interface AppRoutesProps {
  activeScanShelfId: string | null;
  authSession: AuthSession;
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
  refreshVersion: number;
}

interface RefreshableRouteProps {
  refreshVersion: number;
}

interface BookRouteProps extends RefreshableRouteProps {
  deletingBookId: string | null;
  onAddFavoriteBook: (bookId: string) => Promise<void>;
  onDeleteBook: (bookId: string, options: {deleteSourceFiles: boolean}) => Promise<void>;
  onRemoveFavoriteBook: (bookId: string) => Promise<void>;
  pendingFavoriteBookIds: ReadonlySet<string>;
}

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

function HomeRoute({refreshVersion}: RefreshableRouteProps) {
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

function BookshelfCollectionsRoute({refreshVersion}: RefreshableRouteProps) {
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
      shelves={homeData.data.shelves}
    />
  );
}

function LibraryRoute({refreshVersion}: RefreshableRouteProps) {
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
    />
  );
}

function FavoriteRoute({refreshVersion}: RefreshableRouteProps) {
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
      books={favoriteData.items}
      hasMore={favoriteData.hasMore}
      isLoadingMore={favoriteData.isLoadingMore}
      onLoadMore={favoriteData.loadMore}
      onOpenBook={(bookId) => navigateToBook(navigate, bookId, location)}
      onOpenLibrary={() => navigate(appRoutes.library)}
    />
  );
}

function ShelfRoute({refreshVersion}: RefreshableRouteProps) {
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
      shelf={shelfData.data.shelf}
      standaloneBooks={shelfData.books}
      totalBookCount={shelfData.data.totalBookCount}
    />
  );
}

function ShelfCollectionRoute({refreshVersion}: RefreshableRouteProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const {collectionId = '', shelfId = ''} = useParams();
  const shelfData = useShelfCatalogRouteData(shelfId, refreshVersion);
  const collectionViewModel = useShelfCollectionRouteViewModel({
    collectionId,
    isShelfAvailable: Boolean(shelfData.data?.shelf),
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
  if (collectionViewModel.error || !collectionViewModel.collection) {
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

  return (
    <ShelfCollectionDetailView
      collection={collectionViewModel.collection}
      onBack={() => navigate(getBackTarget(location.state, appRoutes.shelf(shelfData.data.shelf.id)))}
      onOpenBook={(book) => navigateToBook(navigate, book.id, location)}
      shelf={shelfData.data.shelf}
    />
  );
}

function BookRoute({
  deletingBookId,
  onAddFavoriteBook,
  onDeleteBook,
  onRemoveFavoriteBook,
  pendingFavoriteBookIds,
  refreshVersion,
}: BookRouteProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const {bookId = ''} = useParams();
  const backTo = getBackTarget(location.state, appRoutes.home);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const bookDetail = useBookDetailRouteData(bookId, refreshVersion);
  const bookChapters = useBookChapters({
    bookId,
    enabled: Boolean(bookDetail.data?.book),
  });

  if (bookDetail.error && !bookDetail.data) {
    return <ErrorPanel message={bookDetail.error} onRetry={() => void bookDetail.retry()} />;
  }
  if (bookDetail.isLoading || !bookDetail.data) {
    return <LoadingPanel />;
  }

  const book = bookDetail.data.book;
  const isFavorite = bookDetail.data.isFavorite;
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

function ReaderRoute({refreshVersion}: RefreshableRouteProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const {bookId = ''} = useParams();
  const backTo = getBackTarget(location.state, appRoutes.home);
  const closeTo = getCloseTarget(location.state);
  const bookDetail = useBookDetailRouteData(bookId, refreshVersion);
  const readerRouteViewModel = useReaderRouteViewModel({
    backTo,
    book: bookDetail.data?.book ?? null,
    bookId,
    closeTo,
    initialChapterId: getInitialChapterId(location.state),
    navigate,
    restoreProgress: getRestoreProgress(location.state),
  });

  if (bookDetail.error && !bookDetail.data) {
    return <ErrorPanel message={bookDetail.error} onRetry={() => void bookDetail.retry()} />;
  }
  if (bookDetail.isLoading || !bookDetail.data) {
    return <LoadingPanel />;
  }

  return <ReaderOverlay {...readerRouteViewModel.readerOverlayProps} />;
}

function SettingsRoute({
  activeScanShelfId,
  authSession,
  isCreatingShelf,
  isDeletingShelf,
  isScanningShelves,
  isUpdatingShelf,
  onCreateShelf,
  onCatalogRefresh,
  onDeleteShelf,
  onScanShelf,
  onScanShelves,
  onSignOut,
  onUpdateShelf,
  refreshVersion,
}: Omit<AppRoutesProps, 'deletingBookId' | 'onAddFavoriteBook' | 'onDeleteBook' | 'onRemoveFavoriteBook' | 'pendingFavoriteBookIds'>) {
  const settingsShelves = useSettingsShelvesRouteData(refreshVersion);

  if (settingsShelves.error && !settingsShelves.data) {
    return <ErrorPanel message={settingsShelves.error} onRetry={() => void settingsShelves.retry()} />;
  }
  if (settingsShelves.isLoading || !settingsShelves.data) {
    return <LoadingPanel />;
  }

  return (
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
      shelves={settingsShelves.data}
    />
  );
}
