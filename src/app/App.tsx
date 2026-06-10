import {useEffect, useLayoutEffect} from 'react';

import {useLocation, useNavigate} from 'react-router-dom';

import {appConfig} from '@/app/config';
import {AppRoutes} from '@/app/router/AppRoutes';
import {appRoutes} from '@/app/router/paths';
import {navigateWithBackTarget} from '@/app/router/routeNavigation';
import {AppHeader} from '@/components/shared/AppHeader';
import {useAuthViewModel} from '@/features/auth/hooks/useAuthViewModel';
import type {AuthSession} from '@/features/auth/models/authSession';
import {AuthView} from '@/features/auth/pages/AuthView';
import {useLibraryCatalogViewModel} from '@/features/library/hooks/useLibraryCatalogViewModel';
import {messages} from '@/i18n';
import {themeClasses} from '@/theme/tokens';

export default function App() {
  const location = useLocation();
  const authViewModel = useAuthViewModel();

  useEffect(() => {
    document.title = appConfig.appName;
  }, []);

  useLayoutEffect(() => {
    window.scrollTo({top: 0, left: 0});
    document.scrollingElement?.scrollTo({top: 0, left: 0});
  }, [location.pathname, location.search]);

  const authSession = authViewModel.session;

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
  const navigate = useNavigate();
  const {
    activeScanShelfId,
    addFavoriteBook,
    catalog,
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
    pendingFavoriteBookIds,
    refreshCatalog,
    removeFavoriteBook,
    retryLoad,
    scanShelf,
    scanShelves,
    updateShelf,
  } = useLibraryCatalogViewModel();

  if (error && !catalog) {
    return (
      <div className={themeClasses.appShell}>
        <AppHeader onHomeClick={() => navigate(appRoutes.home)} />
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

  if (isLoading || !catalog) {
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

  return (
    <div className={themeClasses.appShell}>
      <AppHeader
        onHomeClick={() => navigate(appRoutes.home)}
        onOpenBook={(bookId) => navigateWithBackTarget(navigate, appRoutes.book(bookId), `${location.pathname}${location.search}`)}
      />

      <main className={themeClasses.pageContainer}>
        <AppRoutes
          activeScanShelfId={activeScanShelfId}
          authSession={authSession}
          catalog={catalog}
          deletingBookId={deletingBookId}
          isCreatingShelf={isCreatingShelf}
          isDeletingShelf={isDeletingShelf}
          isScanningShelves={isScanningShelves}
          isUpdatingShelf={isUpdatingShelf}
          onCreateShelf={createShelf}
          onDeleteBook={deleteBook}
          onDeleteShelf={deleteShelf}
          onAddFavoriteBook={addFavoriteBook}
          onRemoveFavoriteBook={removeFavoriteBook}
          onSignOut={onSignOut}
          pendingFavoriteBookIds={pendingFavoriteBookIds}
          onCatalogRefresh={refreshCatalog}
          onScanShelf={scanShelf}
          onScanShelves={scanShelves}
          onUpdateShelf={updateShelf}
        />
      </main>
    </div>
  );
}
