import {useState} from 'react';

import {LogOut, Search, Settings, User} from 'lucide-react';
import {Link, NavLink} from 'react-router-dom';

import {appRoutes} from '@/app/router/paths';
import {DesktopBookSearch} from '@/components/shared/DesktopBookSearch';
import {MobileBookSearchOverlay} from '@/components/shared/MobileBookSearchOverlay';
import {MobileFloatingNav} from '@/components/shared/MobileFloatingNav';
import {messages} from '@/i18n';
import {themeClasses} from '@/theme/tokens';

interface AppHeaderProps {
  onHomeClick: () => void;
  onOpenBook?: (bookId: string) => void;
  onSignOut?: () => void;
}

export function AppHeader({onHomeClick, onOpenBook, onSignOut}: AppHeaderProps) {
  const [isMobileSearchOpen, setIsMobileSearchOpen] = useState(false);
  const isSearchAvailable = onOpenBook !== undefined;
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
            <NavLink className={getNavClassName} end to={appRoutes.favorite}>
              {messages.header.nav.favorite}
            </NavLink>
          </nav>
        </div>

        <div className="flex items-center gap-4">
          <button
            aria-label={messages.header.searchAriaLabel}
            className="rounded-full p-2.5 text-fg-secondary transition-colors hover:bg-accent-soft hover:text-accent disabled:cursor-not-allowed disabled:opacity-50 md:hidden"
            disabled={!isSearchAvailable}
            onClick={() => setIsMobileSearchOpen(true)}
            type="button"
          >
            <Search className="h-5 w-5" />
          </button>

          <DesktopBookSearch
            isAvailable={isSearchAvailable}
            onOpenBook={(bookId) => onOpenBook?.(bookId)}
          />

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
          {onSignOut ? (
            <button
              aria-label={messages.header.signOut}
              className="rounded-full p-2.5 text-fg-secondary transition-colors hover:bg-accent-soft hover:text-accent"
              onClick={onSignOut}
              title={messages.header.signOut}
              type="button"
            >
              <LogOut className="h-5 w-5" />
            </button>
          ) : null}
        </div>
      </div>

      <MobileFloatingNav />

      {onOpenBook ? (
        <MobileBookSearchOverlay
          isOpen={isMobileSearchOpen}
          onClose={() => setIsMobileSearchOpen(false)}
          onOpenBook={onOpenBook}
        />
      ) : null}
    </header>
  );
}
