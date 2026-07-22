export const standaloneDisplayModeQuery = '(display-mode: standalone)';

interface NavigatorWithStandalone extends Navigator {
  standalone?: boolean;
}

export function resolveStandaloneDisplayMode(
  displayModeMatches: boolean,
  navigatorStandalone: boolean | undefined,
) {
  return displayModeMatches || navigatorStandalone === true;
}

export function isRunningInStandaloneDisplayMode() {
  if (typeof window === 'undefined') {
    return false;
  }

  return resolveStandaloneDisplayMode(
    window.matchMedia(standaloneDisplayModeQuery).matches,
    (window.navigator as NavigatorWithStandalone).standalone,
  );
}
