import {useEffect, useMemo} from 'react';

import {warmImageUrls} from '@/components/shared/imageWarmCache';
import type {ReadingBook, RecentBook, ShelfCard} from '@/features/library/models/types';
import {selectBookListCover} from '@/features/library/models/coverPresentation';

export function useHomeImageWarmup(input: {
  currentlyReading: ReadingBook | null;
  recentlyAdded: RecentBook[];
  recentlyReading: ReadingBook[];
  shelves: ShelfCard[];
}) {
  const {currentlyReading, recentlyAdded, recentlyReading, shelves} = input;
  const urls = useMemo(() => selectHomeWarmImageUrls({
    currentlyReading,
    recentlyAdded,
    recentlyReading,
    shelves,
  }), [
    currentlyReading,
    recentlyAdded,
    recentlyReading,
    shelves,
  ]);

  useEffect(() => {
    warmImageUrls(urls.slice(0, 8), 'critical');
    warmImageUrls(urls.slice(8), 'background');
  }, [urls]);
}

export function selectHomeWarmImageUrls({
  currentlyReading,
  recentlyAdded,
  recentlyReading,
  shelves,
}: {
  currentlyReading: ReadingBook | null;
  recentlyAdded: RecentBook[];
  recentlyReading: ReadingBook[];
  shelves: ShelfCard[];
}) {
  const shelfUrls = shelves
    .slice(0, 6)
    .flatMap((shelf) => shelf.covers.slice(0, 4));
  const urls = [
    ...shelfUrls.slice(0, 12),
    ...(currentlyReading ? [selectBookListCover(currentlyReading)] : []),
    ...recentlyReading.slice(0, 6).map(selectBookListCover),
    ...recentlyAdded.slice(0, 6).map(selectBookListCover),
    ...shelfUrls.slice(12),
  ];

  return [...new Set(urls.filter(Boolean))].slice(0, 28);
}
