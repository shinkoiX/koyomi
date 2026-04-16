import {useEffect} from 'react';

import {useNavigate} from 'react-router-dom';

import {appConfig} from '@/app/config';
import {AppRoutes} from '@/app/router/AppRoutes';
import {appRoutes} from '@/app/router/paths';
import {AppHeader} from '@/components/shared/AppHeader';
import {messages} from '@/i18n';
import {useLibraryCatalog} from '@/features/library/hooks/useLibraryCatalog';
import {themeClasses} from '@/theme/tokens';

export default function App() {
  const navigate = useNavigate();
  const {catalog, isLoading} = useLibraryCatalog();

  useEffect(() => {
    document.title = appConfig.appName;
  }, []);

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
        <AppRoutes catalog={catalog} />
      </main>
    </div>
  );
}
