import {useState} from 'react';

import {Search, Settings, User} from 'lucide-react';
import {Link, NavLink} from 'react-router-dom';

import {appRoutes} from '@/app/router/paths';
import {DesktopBookSearch} from '@/components/shared/DesktopBookSearch';
import {MobileBookSearchOverlay} from '@/components/shared/MobileBookSearchOverlay';
import {MobileFloatingNav} from '@/components/shared/MobileFloatingNav';
import {messages} from '@/i18n';
import {themeClasses} from '@/theme/tokens';

interface AppHeaderProps {
  hideMobileNavigation?: boolean;
  onHomeClick: () => void;
  onOpenBook?: (bookId: string) => void;
  onPrefetchBook?: (bookId: string) => void;
  onPrefetchFavorite?: () => void;
  onPrefetchLibrary?: () => void;
  onPrefetchSettings?: () => void;
}

export function AppHeader({
  hideMobileNavigation = false,
  onHomeClick,
  onOpenBook,
  onPrefetchBook,
  onPrefetchFavorite,
  onPrefetchLibrary,
  onPrefetchSettings,
}: AppHeaderProps) {
  const [isMobileSearchOpen, setIsMobileSearchOpen] = useState(false);
  const isSearchAvailable = onOpenBook !== undefined;
  const getNavClassName = ({isActive}: {isActive: boolean}) =>
    isActive ? 'text-fg-primary' : 'transition-colors hover:text-fg-primary';

  return (
    <header className="sticky top-0 z-50 border-b border-border-subtle bg-surface px-[var(--koyomi-spacing-header-horizontal)] py-[var(--koyomi-spacing-header-vertical)]">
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
            <NavLink
              className={getNavClassName}
              end
              onFocus={onPrefetchLibrary}
              onPointerEnter={onPrefetchLibrary}
              onTouchStart={onPrefetchLibrary}
              to={appRoutes.library}
            >
              {messages.header.nav.library}
            </NavLink>
            <NavLink
              className={getNavClassName}
              end
              onFocus={onPrefetchFavorite}
              onPointerEnter={onPrefetchFavorite}
              onTouchStart={onPrefetchFavorite}
              to={appRoutes.favorite}
            >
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
            <Search className="h-[var(--koyomi-size-icon-default)] w-[var(--koyomi-size-icon-default)]" />
          </button>

          <DesktopBookSearch
            isAvailable={isSearchAvailable}
            onOpenBook={(bookId) => onOpenBook?.(bookId)}
            onPrefetchBook={(bookId) => onPrefetchBook?.(bookId)}
          />

          <Link
            aria-label={messages.header.settings}
            className="rounded-full p-2.5 text-fg-secondary transition-colors hover:bg-accent-soft hover:text-accent"
            onFocus={onPrefetchSettings}
            onPointerEnter={onPrefetchSettings}
            onTouchStart={onPrefetchSettings}
            to={`${appRoutes.settings}?tab=theme`}
          >
            <Settings className="h-[var(--koyomi-size-icon-default)] w-[var(--koyomi-size-icon-default)]" />
          </Link>
          <Link
            aria-label={messages.header.profile}
            className="rounded-full p-2.5 text-fg-secondary transition-colors hover:bg-accent-soft hover:text-accent"
            onFocus={onPrefetchSettings}
            onPointerEnter={onPrefetchSettings}
            onTouchStart={onPrefetchSettings}
            to={`${appRoutes.settings}?tab=user`}
          >
            <User className="h-[var(--koyomi-size-icon-default)] w-[var(--koyomi-size-icon-default)]" />
          </Link>
        </div>
      </div>

      <MobileFloatingNav
        isHidden={hideMobileNavigation}
        onPrefetchFavorite={onPrefetchFavorite}
        onPrefetchLibrary={onPrefetchLibrary}
      />

      {onOpenBook ? (
        <MobileBookSearchOverlay
          isOpen={isMobileSearchOpen}
          onClose={() => setIsMobileSearchOpen(false)}
          onOpenBook={onOpenBook}
          onPrefetchBook={(bookId) => onPrefetchBook?.(bookId)}
        />
      ) : null}
    </header>
  );
}
