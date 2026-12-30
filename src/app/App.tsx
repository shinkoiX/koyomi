import {lazy, Suspense, useEffect, useState} from 'react';

import {matchPath, Route, Routes, useLocation, useNavigate} from 'react-router-dom';

import {appConfig} from '@/app/config';
import {AppRoutes} from '@/app/router/AppRoutes';
import {
  warmFavoriteCatalogRouteData,
  warmLibraryCatalogRouteData,
  warmSettingsShelvesRouteData,
} from '@/app/router/catalogRoutePrefetch';
import {warmBookRouteData} from '@/app/router/catalogRoutePreload';
import {appRoutes} from '@/app/router/paths';
import {
  loadReaderBootstrap,
  preloadReaderRouteChunk,
  warmStartupReaderBootstrap,
} from '@/app/router/readerBootstrapPreload';
import {LoadingPanel} from '@/app/router/RoutePanels';
import {hasBookRouteState, navigateWithBackTarget, type BookRouteState} from '@/app/router/routeNavigation';
import {
  readStartupReaderRouteState,
  readStartupReaderRouteUpdatedAt,
  writeStartupRouteState,
} from '@/app/router/startupRouteState';
import {useRouteScrollRestoration} from '@/app/router/useRouteScrollRestoration';
import {AppHeader} from '@/components/shared/AppHeader';
import {useAuthViewModel} from '@/features/auth/hooks/useAuthViewModel';
import {
  hasOptimisticAuthSessionHint,
  type AuthSession,
} from '@/features/auth/models/authSession';
import {AuthView} from '@/features/auth/pages/AuthView';
import {useLibraryCatalogViewModel} from '@/features/library/hooks/useLibraryCatalogViewModel';
import {
  BookSelectionProvider,
  useBookSelection,
} from '@/features/library/selection/BookSelectionContext';
import {messages} from '@/i18n';
import {themeClasses} from '@/theme/tokens';

const ReaderRoute = lazy(() => import('@/app/router/routes/ReaderRoute'));
const TemporaryEpubReaderRoute = lazy(() => import('@/app/router/routes/TemporaryEpubReaderRoute'));

export default function App() {
  const location = useLocation();
  const authViewModel = useAuthViewModel();
  const authSession = authViewModel.session;

  useEffect(() => {
    document.title = appConfig.appName;
  }, []);

  useEffect(() => {
    if (!authSession && !hasOptimisticAuthSessionHint()) {
      return;
    }

    const directReaderMatch = matchPath({end: true, path: '/read/:bookId'}, location.pathname);
    if (directReaderMatch?.params.bookId && !hasBookRouteState(location.state)) {
      const startupReader = readStartupReaderRouteState();
      const shouldResolveSeries =
        startupReader?.bookId === directReaderMatch.params.bookId && !isBrowserReloadNavigation();
      warmStartupReaderBootstrap(directReaderMatch.params.bookId, shouldResolveSeries);
      return;
    }

    if (location.pathname === appRoutes.home && !location.search && !location.hash) {
      const startupReader = readStartupReaderRouteState();
      if (startupReader) {
        warmStartupReaderBootstrap(startupReader.bookId, true);
      }
    }
  }, [authSession, location.hash, location.pathname, location.search, location.state]);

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
  const [initialPathname] = useState(() => location.pathname);
  const [isReloadNavigation] = useState(isBrowserReloadNavigation);
  const [startupReaderRoute] = useState(readStartupReaderRouteState);
  const [startupReaderUpdatedAt] = useState(readStartupReaderRouteUpdatedAt);
  const [hasHandledStartupRoute, setHasHandledStartupRoute] = useState(false);
  const directReaderMatch = matchPath({end: true, path: '/read/:bookId'}, location.pathname);
  const directReaderBookId = directReaderMatch?.params.bookId ?? null;
  const shouldResumeReaderFromHome = !hasHandledStartupRoute &&
    initialPathname === appRoutes.home &&
    location.pathname === appRoutes.home &&
    !location.search &&
    !location.hash &&
    startupReaderRoute !== null;
  const shouldResumeDirectReader = !hasHandledStartupRoute &&
    !isReloadNavigation &&
    !hasBookRouteState(location.state) &&
    directReaderBookId !== null &&
    initialPathname === location.pathname &&
    startupReaderRoute?.bookId === directReaderBookId;
  const shouldResolveStartupReader = shouldResumeReaderFromHome || shouldResumeDirectReader;
  const isStandaloneReaderRoute = Boolean(
    directReaderBookId ||
    matchPath({end: true, path: '/read/temporary/:documentId'}, location.pathname),
  );

  useEffect(() => {
    if (shouldResolveStartupReader) {
      return;
    }

    setHasHandledStartupRoute(true);
    writeStartupRouteState(location);
  }, [location, shouldResolveStartupReader]);

  return (
    <BookSelectionProvider scopeKey={`${location.pathname}${location.search}`}>
      {shouldResolveStartupReader && startupReaderRoute ? (
        <StartupReaderRouteResolver
          bookId={startupReaderRoute.bookId}
          minProgressUpdatedAt={shouldResumeDirectReader ? startupReaderUpdatedAt : undefined}
          onResolved={shouldResumeDirectReader ? () => setHasHandledStartupRoute(true) : undefined}
          replace={shouldResumeDirectReader}
        />
      ) : isStandaloneReaderRoute ? (
        <ReaderAppShell />
      ) : (
        <CatalogAppShell
          authSession={authSession}
          onSignOut={onSignOut}
        />
      )}
    </BookSelectionProvider>
  );
}

function ReaderAppShell() {
  return (
    <Routes>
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
            <ReaderRoute refreshVersion={0} />
          </Suspense>
        )}
        path="/read/:bookId"
      />
    </Routes>
  );
}

function StartupReaderRouteResolver({
  bookId,
  minProgressUpdatedAt,
  onResolved,
  replace,
}: {
  bookId: string;
  minProgressUpdatedAt?: string;
  onResolved?: () => void;
  replace: boolean;
}) {
  const navigate = useNavigate();

  useEffect(() => {
    let isCancelled = false;
    void preloadReaderRouteChunk();

    async function resolveAndOpen() {
      let targetBookId = bookId;
      let resumeChapterId: string | undefined;
      let shouldSkipSwitch = false;

      try {
        const bootstrap = await loadReaderBootstrap(bookId, {resolveSeries: true});

        if (
          bootstrap.changed &&
          minProgressUpdatedAt !== undefined &&
          !isProgressNewerThanTimestamp(bootstrap.progress?.updatedAt, minProgressUpdatedAt)
        ) {
          shouldSkipSwitch = true;
        } else {
          targetBookId = bootstrap.targetBookId;
          resumeChapterId = bootstrap.progress?.chapterId;
        }
      } catch {
        // Fall back to the stored bookId when bootstrap resolution fails.
      }

      if (isCancelled) {
        return;
      }

      if (shouldSkipSwitch) {
        onResolved?.();
        return;
      }

      void navigate(appRoutes.reader(targetBookId), {
        replace,
        state: {
          backTo: appRoutes.home,
          closeTo: appRoutes.home,
          restoreProgress: true,
          ...(resumeChapterId ? {resumeChapterId} : {}),
        } satisfies BookRouteState,
      });
      onResolved?.();
    }

    void resolveAndOpen();

    return () => {
      isCancelled = true;
    };
  }, [bookId, minProgressUpdatedAt, navigate, onResolved, replace]);

  return <LoadingAppShell />;
}

function isBrowserReloadNavigation() {
  if (typeof performance === 'undefined' || typeof performance.getEntriesByType !== 'function') {
    return false;
  }

  const entry = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
  return entry?.type === 'reload';
}

function isProgressNewerThanTimestamp(
  progressUpdatedAt: string | undefined,
  referenceTimestamp: string,
) {
  if (!progressUpdatedAt) {
    return false;
  }

  const progressMs = Date.parse(progressUpdatedAt);
  const referenceMs = Date.parse(referenceTimestamp);

  if (!Number.isFinite(progressMs) || !Number.isFinite(referenceMs)) {
    return true;
  }

  return progressMs > referenceMs;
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

  const isWideSettingsPage = location.pathname === appRoutes.settings
    && new URLSearchParams(location.search).get('tab') === 'metadata';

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

      <main
        className={themeClasses.pageContainer}
        style={isWideSettingsPage ? {maxWidth: '96rem'} : undefined}
      >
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
