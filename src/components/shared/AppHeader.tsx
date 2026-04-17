import {Search, Settings, User} from 'lucide-react';
import {Link, NavLink} from 'react-router-dom';

import {appRoutes} from '@/app/router/paths';
import {messages} from '@/i18n';
import {themeClasses} from '@/theme/tokens';

interface AppHeaderProps {
  onHomeClick: () => void;
}

export function AppHeader({onHomeClick}: AppHeaderProps) {
  const getNavClassName = ({isActive}: {isActive: boolean}) =>
    isActive ? 'text-fg-primary' : 'transition-colors hover:text-fg-primary';

  return (
    <header className="sticky top-0 z-50 border-b border-border-subtle bg-surface px-6 py-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-8">
          <button
            className="cursor-pointer text-xl font-bold tracking-tighter"
            onClick={onHomeClick}
            type="button"
          >
            {messages.header.brand}
          </button>

          <nav className={`hidden items-center gap-6 text-sm font-semibold lg:flex ${themeClasses.textSecondary}`}>
            <NavLink className={getNavClassName} end to={appRoutes.home}>
              {messages.header.nav.home}
            </NavLink>
            <NavLink className={getNavClassName} end to={appRoutes.library}>
              {messages.header.nav.library}
            </NavLink>
            <Link className="transition-colors hover:text-fg-primary" to={appRoutes.home}>
              {messages.header.nav.discover}
            </Link>
          </nav>
        </div>

        <div className="flex items-center gap-4">
          <div className="relative hidden w-64 md:block">
            <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-tertiary" />
            <input
              className="w-full rounded-full border border-transparent bg-surface-muted py-2.5 pl-11 pr-4 text-sm font-medium transition-all hover:border-accent-soft hover:bg-surface focus:border-accent focus:bg-surface focus:outline-none focus:ring-4 focus:ring-accent-soft"
              placeholder={messages.header.searchPlaceholder}
              type="text"
            />
          </div>

          <Link
            aria-label={messages.header.settings}
            className="rounded-full p-2.5 text-fg-secondary transition-colors hover:bg-accent-soft hover:text-accent"
            to={`${appRoutes.settings}?tab=theme`}
          >
            <Settings className="h-5 w-5" />
          </Link>
          <Link
            aria-label={messages.header.profile}
            className="rounded-full p-2.5 text-fg-secondary transition-colors hover:bg-accent-soft hover:text-accent"
            to={`${appRoutes.settings}?tab=user`}
          >
            <User className="h-5 w-5" />
          </Link>
        </div>
      </div>
    </header>
  );
}
