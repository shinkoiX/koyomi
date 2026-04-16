import {useEffect} from 'react';

import {useNavigate} from 'react-router-dom';

import {appConfig} from '@/app/config';
import {AppRoutes} from '@/app/router/AppRoutes';
import {appRoutes} from '@/app/router/paths';
import {AppHeader} from '@/components/shared/AppHeader';
import {useLibraryCatalogViewModel} from '@/features/library/hooks/useLibraryCatalogViewModel';
import {messages} from '@/i18n';
import {themeClasses} from '@/theme/tokens';

export default function App() {
  const navigate = useNavigate();
  const {
    catalog,
    createShelf,
    deleteShelf,
    error,
    isCreatingShelf,
    isDeletingShelf,
    isLoading,
    isUpdatingShelf,
    retryLoad,
    updateShelf,
  } = useLibraryCatalogViewModel();

  useEffect(() => {
    document.title = appConfig.appName;
  }, []);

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
      <AppHeader onHomeClick={() => navigate(appRoutes.home)} />

      <main className={themeClasses.pageContainer}>
        <AppRoutes
          catalog={catalog}
          isCreatingShelf={isCreatingShelf}
          isDeletingShelf={isDeletingShelf}
          isUpdatingShelf={isUpdatingShelf}
          onCreateShelf={createShelf}
          onDeleteShelf={deleteShelf}
          onUpdateShelf={updateShelf}
        />
      </main>
    </div>
  );
}
