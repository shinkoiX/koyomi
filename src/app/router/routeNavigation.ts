import type {Location, NavigateFunction} from 'react-router-dom';

import {appRoutes} from '@/app/router/paths';

export interface BookRouteState {
  backTo?: string;
  closeTo?: string;
  initialChapterId?: string;
  resumeChapterId?: string;
  initialIndex?: number;
  initialSide?: 'left' | 'right';
  fromSeries?: boolean;
  restoreProgress?: boolean;
}

export function navigateToBook(
  navigate: NavigateFunction,
  bookId: string,
  location: Location,
) {
  navigateWithBackTarget(navigate, appRoutes.book(bookId), `${location.pathname}${location.search}`);
}

export function navigateWithBackTarget(
  navigate: NavigateFunction,
  to: string,
  backTo: string,
) {
  void navigate(to, {
    state: {
      backTo,
    } satisfies BookRouteState,
  });
}

export function getBackTarget(state: unknown, fallback: string) {
  if (typeof state === 'object' && state !== null && 'backTo' in state && typeof state.backTo === 'string' && state.backTo) {
    return state.backTo;
  }

  return fallback;
}

export function hasBookRouteState(state: unknown) {
  return (
    typeof state === 'object' &&
    state !== null &&
    (
      'backTo' in state ||
      'closeTo' in state ||
      'initialChapterId' in state ||
      'restoreProgress' in state
    )
  );
}
