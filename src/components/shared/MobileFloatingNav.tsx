import {useEffect, useRef, useState} from 'react';

import {Compass, Home, LibraryBig} from 'lucide-react';
import {Link, NavLink} from 'react-router-dom';

import {appRoutes} from '@/app/router/paths';
import {messages} from '@/i18n';

export function MobileFloatingNav() {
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
    `flex h-11 w-11 items-center justify-center rounded-full transition-colors ${
      isActive ? 'bg-fg-primary text-surface shadow-sm' : 'text-fg-secondary hover:bg-surface-muted hover:text-fg-primary'
    }`;

  return (
    <nav
      aria-label={messages.header.mobileNavigation}
      className={`fixed bottom-[calc(env(safe-area-inset-bottom)+1.25rem)] left-1/2 z-40 flex -translate-x-1/2 items-center gap-1 rounded-full border border-border-subtle bg-surface/95 p-1.5 shadow-lg shadow-fg-primary/10 backdrop-blur transition-all duration-300 lg:hidden ${
        isVisible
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
        <Home className="h-5 w-5" />
      </NavLink>
      <NavLink
        aria-label={messages.header.nav.library}
        className={getMobileNavClassName}
        end
        title={messages.header.nav.library}
        to={appRoutes.library}
      >
        <LibraryBig className="h-5 w-5" />
      </NavLink>
      <Link
        aria-label={messages.header.nav.discover}
        className="flex h-11 w-11 items-center justify-center rounded-full text-fg-secondary transition-colors hover:bg-surface-muted hover:text-fg-primary"
        title={messages.header.nav.discover}
        to={appRoutes.home}
      >
        <Compass className="h-5 w-5" />
      </Link>
    </nav>
  );
}
