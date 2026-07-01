import {useEffect, useState} from 'react';

import type {
  MangaReaderPageLayoutMode,
  MangaReaderResolvedPageLayout,
} from '@/features/reader/config/mangaAppearanceSettings';

const mangaReaderDoublePageMediaQuery = '(min-width: 1024px)';

export function useMangaReaderResolvedPageLayout(
  pageLayoutMode: MangaReaderPageLayoutMode,
  enabled: boolean,
): MangaReaderResolvedPageLayout {
  const [isDoublePageViewport, setIsDoublePageViewport] = useState(() => getIsDoublePageViewport());

  useEffect(() => {
    if (!enabled || pageLayoutMode !== 'adaptive') {
      return;
    }

    const mediaQueryList = getMangaReaderDoublePageMediaQueryList();

    if (!mediaQueryList) {
      setIsDoublePageViewport(false);
      return;
    }

    const updateViewportMatch = () => setIsDoublePageViewport(mediaQueryList.matches);

    updateViewportMatch();
    subscribeToMediaQueryList(mediaQueryList, updateViewportMatch);

    return () => unsubscribeFromMediaQueryList(mediaQueryList, updateViewportMatch);
  }, [enabled, pageLayoutMode]);

  if (pageLayoutMode === 'adaptive') {
    return isDoublePageViewport ? 'double' : 'single';
  }

  return pageLayoutMode;
}

function getIsDoublePageViewport() {
  return getMangaReaderDoublePageMediaQueryList()?.matches ?? false;
}

function getMangaReaderDoublePageMediaQueryList() {
  return typeof window === 'undefined' || typeof window.matchMedia !== 'function'
    ? null
    : window.matchMedia(mangaReaderDoublePageMediaQuery);
}

function subscribeToMediaQueryList(mediaQueryList: MediaQueryList, listener: () => void) {
  if (typeof mediaQueryList.addEventListener === 'function') {
    mediaQueryList.addEventListener('change', listener);
    return;
  }

  mediaQueryList.addListener(listener);
}

function unsubscribeFromMediaQueryList(mediaQueryList: MediaQueryList, listener: () => void) {
  if (typeof mediaQueryList.removeEventListener === 'function') {
    mediaQueryList.removeEventListener('change', listener);
    return;
  }

  mediaQueryList.removeListener(listener);
}
