import {useCallback, useEffect, useState} from 'react';

import {useLocation, useNavigate} from 'react-router-dom';

import {appConfig} from '@/app/config';
import {AppRoutes} from '@/app/router/AppRoutes';
import {
  warmFavoriteCatalogRouteData,
  warmLibraryCatalogRouteData,
  warmSettingsShelvesRouteData,
} from '@/app/router/catalogRoutePrefetch';
import {warmBookRouteData} from '@/app/router/catalogRoutePreload';
import {appRoutes} from '@/app/router/paths';
import {navigateWithBackTarget, type BookRouteState} from '@/app/router/routeNavigation';
import {readStartupReaderRouteState, writeStartupRouteState} from '@/app/router/startupRouteState';
import {useRouteScrollRestoration} from '@/app/router/useRouteScrollRestoration';
import {AppHeader} from '@/components/shared/AppHeader';
import {useAuthViewModel} from '@/features/auth/hooks/useAuthViewModel';
import type {AuthSession} from '@/features/auth/models/authSession';
import {AuthView} from '@/features/auth/pages/AuthView';
import {useLibraryCatalogViewModel} from '@/features/library/hooks/useLibraryCatalogViewModel';
import {
  BookSelectionProvider,
  useBookSelection,
} from '@/features/library/selection/BookSelectionContext';
import {messages} from '@/i18n';
import {libraryGateway} from '@/services/library/libraryGateway';
import {themeClasses} from '@/theme/tokens';

export default function App() {
  const location = useLocation();
  const authViewModel = useAuthViewModel();
  const authSession = authViewModel.session;

  useEffect(() => {
    document.title = appConfig.appName;
  }, []);

  if (!authSession) {
    if (authViewModel.isInitializing) {
      return (
        <div className={`${themeClasses.appShell} flex min-h-screen items-center justify-center px-6 py-10`}>
          <div className="text-sm text-fg-secondary">{messages.auth.verifyingSession}</div>
        </div>
      );
    }

    return <AuthView viewModel={authViewModel} />;
  }

  return <AuthenticatedApp authSession={authSession} onSignOut={authViewModel.signOut} />;
}

function AuthenticatedApp({
  authSession,
  onSignOut,
}: {
  authSession: AuthSession;
  onSignOut: () => void;
}) {
  const location = useLocation();
  const [startupReaderRoute] = useState(readStartupReaderRouteState);
  const [hasHandledStartupRoute, setHasHandledStartupRoute] = useState(false);
  const completeStartupRoute = useCallback(() => setHasHandledStartupRoute(true), []);
  const shouldResumeReaderFromHome = !hasHandledStartupRoute &&
    location.pathname === appRoutes.home &&
    !location.search &&
    !location.hash &&
    startupReaderRoute !== null;

  useEffect(() => {
    if (shouldResumeReaderFromHome) {
      return;
    }

    setHasHandledStartupRoute(true);
    writeStartupRouteState(location);
  }, [location, shouldResumeReaderFromHome]);

  return (
    <BookSelectionProvider scopeKey={`${location.pathname}${location.search}`}>
      {shouldResumeReaderFromHome ? (
        <StartupReaderRouteResolver
          onComplete={completeStartupRoute}
        />
      ) : (
        <CatalogAppShell
          authSession={authSession}
          onSignOut={onSignOut}
        />
      )}
    </BookSelectionProvider>
  );
}

function StartupReaderRouteResolver({
  onComplete,
}: {
  onComplete: () => void;
}) {
  const navigate = useNavigate();

  useEffect(() => {
    let isActive = true;

    async function resolveStartupReaderRoute() {
      try {
        const currentReadingBook = await libraryGateway.getCurrentReadingBook();

        if (!isActive) {
          return;
        }

        onComplete();

        if (currentReadingBook) {
          void navigate(appRoutes.reader(currentReadingBook.id), {
            state: {
              backTo: appRoutes.home,
              closeTo: appRoutes.home,
              restoreProgress: true,
            } satisfies BookRouteState,
          });
        }
      } catch {
        if (isActive) {
          onComplete();
        }
      }
    }

    void resolveStartupReaderRoute();

    return () => {
      isActive = false;
    };
  }, [navigate, onComplete]);

  return <LoadingAppShell />;
}

function CatalogAppShell({
  authSession,
  onSignOut,
}: {
  authSession: AuthSession;
  onSignOut: () => void;
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const bookSelection = useBookSelection();
  const routeScrollKey = `${location.pathname}${location.search}`;
  const {
    activeScanShelfId,
    addFavoriteBook,
    clearBookCompleted,
    clearMangaVolumesCompleted,
    createShelf,
    deleteBook,
    deleteShelf,
    deletingBookId,
    error,
    isCreatingShelf,
    isDeletingShelf,
    isLoading,
    isScanningShelves,
    isUpdatingShelf,
    markBookCompleted,
    markMangaVolumesCompleted,
    pendingCompletedBookIds,
    pendingFavoriteBookIds,
    pendingMangaVolumeBookIds,
    refreshCatalog,
    refreshVersion,
    removeFavoriteBook,
    retryLoad,
    scanShelf,
    scanShelves,
    updateShelf,
  } = useLibraryCatalogViewModel();

  useRouteScrollRestoration(routeScrollKey);

  if (error) {
    return (
      <div className={themeClasses.appShell}>
        <AppHeader
          hideMobileNavigation={bookSelection.isActive}
          onHomeClick={() => navigate(appRoutes.home)}
        />
        <main className={themeClasses.pageContainer}>
          <div className="space-y-4 rounded-2xl border border-border-subtle bg-surface p-10 text-center text-fg-secondary shadow-sm">
            <p>{error}</p>
            <button
              className={`rounded-full px-6 py-3 text-sm font-semibold ${themeClasses.primaryButton}`}
              onClick={() => void retryLoad()}
              type="button"
            >
              {messages.common.retry}
            </button>
          </div>
        </main>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className={themeClasses.appShell}>
        <AppHeader
          hideMobileNavigation={bookSelection.isActive}
          onHomeClick={() => navigate(appRoutes.home)}
        />
        <main className={themeClasses.pageContainer}>
          <div className="rounded-2xl border border-border-subtle bg-surface p-10 text-center text-fg-secondary shadow-sm">
            {messages.common.loading}
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className={themeClasses.appShell}>
      <AppHeader
        hideMobileNavigation={bookSelection.isActive}
        onHomeClick={() => navigate(appRoutes.home)}
        onOpenBook={(bookId) => navigateWithBackTarget(navigate, appRoutes.book(bookId), `${location.pathname}${location.search}`)}
        onPrefetchBook={warmBookRouteData}
        onPrefetchFavorite={warmFavoriteCatalogRouteData}
        onPrefetchLibrary={warmLibraryCatalogRouteData}
        onPrefetchSettings={warmSettingsShelvesRouteData}
      />

      <main className={themeClasses.pageContainer}>
        <AppRoutes
          activeScanShelfId={activeScanShelfId}
          authSession={authSession}
          deletingBookId={deletingBookId}
          isCreatingShelf={isCreatingShelf}
          isDeletingShelf={isDeletingShelf}
          isScanningShelves={isScanningShelves}
          isUpdatingShelf={isUpdatingShelf}
          onCreateShelf={createShelf}
          onClearBookCompleted={clearBookCompleted}
          onClearMangaVolumesCompleted={clearMangaVolumesCompleted}
          onDeleteBook={deleteBook}
          onDeleteShelf={deleteShelf}
          onAddFavoriteBook={addFavoriteBook}
          onMarkBookCompleted={markBookCompleted}
          onMarkMangaVolumesCompleted={markMangaVolumesCompleted}
          onRemoveFavoriteBook={removeFavoriteBook}
          onSignOut={onSignOut}
          pendingFavoriteBookIds={pendingFavoriteBookIds}
          pendingCompletedBookIds={pendingCompletedBookIds}
          pendingMangaVolumeBookIds={pendingMangaVolumeBookIds}
          onCatalogRefresh={refreshCatalog}
          refreshVersion={refreshVersion}
          onScanShelf={scanShelf}
          onScanShelves={scanShelves}
          onUpdateShelf={updateShelf}
        />
      </main>
    </div>
  );
}

function LoadingAppShell() {
  const navigate = useNavigate();

  return (
    <div className={themeClasses.appShell}>
      <AppHeader onHomeClick={() => navigate(appRoutes.home)} />
      <main className={themeClasses.pageContainer}>
        <div className="rounded-2xl border border-border-subtle bg-surface p-10 text-center text-fg-secondary shadow-sm">
          {messages.common.loading}
        </div>
      </main>
    </div>
  );
}
