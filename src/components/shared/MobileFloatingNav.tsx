import {useEffect, useRef, useState} from 'react';

import {Heart, Home, LibraryBig} from 'lucide-react';
import {NavLink} from 'react-router-dom';

import {appRoutes} from '@/app/router/paths';
import {messages} from '@/i18n';

interface MobileFloatingNavProps {
  isHidden?: boolean;
  onPrefetchFavorite?: () => void;
  onPrefetchLibrary?: () => void;
}

export function MobileFloatingNav({
  isHidden = false,
  onPrefetchFavorite,
  onPrefetchLibrary,
}: MobileFloatingNavProps) {
  const [isVisible, setIsVisible] = useState(true);
  const lastScrollYRef = useRef(0);

  useEffect(() => {
    lastScrollYRef.current = window.scrollY;

    const handleScroll = () => {
      const currentScrollY = window.scrollY;
      const scrollDelta = currentScrollY - lastScrollYRef.current;

      if (currentScrollY < 24) {
        setIsVisible(true);
      } else if (scrollDelta > 8) {
        setIsVisible(false);
      } else if (scrollDelta < -4) {
        setIsVisible(true);
      }

      lastScrollYRef.current = currentScrollY;
    };

    window.addEventListener('scroll', handleScroll, {passive: true});

    return () => {
      window.removeEventListener('scroll', handleScroll);
    };
  }, []);

  const getMobileNavClassName = ({isActive}: {isActive: boolean}) =>
    `flex h-[var(--koyomi-size-mobile-navigation-item)] w-[var(--koyomi-size-mobile-navigation-item)] items-center justify-center rounded-full transition-colors ${
      isActive ? 'bg-fg-primary text-surface shadow-sm' : 'text-fg-secondary hover:bg-surface-muted hover:text-fg-primary'
    }`;

  return (
    <nav
      aria-label={messages.header.mobileNavigation}
      className={`fixed bottom-[calc(env(safe-area-inset-bottom)+var(--koyomi-spacing-mobile-navigation-bottom))] left-1/2 z-40 flex -translate-x-1/2 items-center gap-[var(--koyomi-spacing-mobile-navigation-gap)] rounded-full border border-border-subtle bg-surface/95 p-[var(--koyomi-spacing-mobile-navigation-padding)] shadow-lg shadow-fg-primary/10 backdrop-blur transition-all duration-[var(--koyomi-duration-page)] lg:hidden ${
        isVisible && !isHidden
          ? 'pointer-events-auto translate-y-0 opacity-100'
          : 'pointer-events-none translate-y-6 opacity-0'
      }`}
    >
      <NavLink
        aria-label={messages.header.nav.home}
        className={getMobileNavClassName}
        end
        title={messages.header.nav.home}
        to={appRoutes.home}
      >
        <Home className="h-[var(--koyomi-size-icon-default)] w-[var(--koyomi-size-icon-default)]" />
      </NavLink>
      <NavLink
        aria-label={messages.header.nav.library}
        className={getMobileNavClassName}
        end
        onFocus={onPrefetchLibrary}
        onPointerEnter={onPrefetchLibrary}
        onTouchStart={onPrefetchLibrary}
        title={messages.header.nav.library}
        to={appRoutes.library}
      >
        <LibraryBig className="h-[var(--koyomi-size-icon-default)] w-[var(--koyomi-size-icon-default)]" />
      </NavLink>
      <NavLink
        aria-label={messages.header.nav.favorite}
        className={getMobileNavClassName}
        end
        onFocus={onPrefetchFavorite}
        onPointerEnter={onPrefetchFavorite}
        onTouchStart={onPrefetchFavorite}
        title={messages.header.nav.favorite}
        to={appRoutes.favorite}
      >
        <Heart className="h-[var(--koyomi-size-icon-default)] w-[var(--koyomi-size-icon-default)]" />
      </NavLink>
    </nav>
  );
}
