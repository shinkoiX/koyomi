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
    warmImageUrls(urls);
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
  return [
    ...shelves.slice(0, 10).flatMap((shelf) => shelf.covers),
    ...(currentlyReading ? [selectBookListCover(currentlyReading)] : []),
    ...recentlyReading.slice(0, 6).map(selectBookListCover),
    ...recentlyAdded.slice(0, 8).map(selectBookListCover),
  ].filter(Boolean);
}
