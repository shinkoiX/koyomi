import {selectBookListCover} from '@/features/library/models/coverPresentation';
import type {
  ReadingBook,
  RecentBook,
  ShelfCard,
} from '@/features/library/models/types';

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
  const urls = [
    ...(currentlyReading ? [selectBookListCover(currentlyReading)] : []),
    ...recentlyReading.slice(0, 6).map(selectBookListCover),
    ...recentlyAdded.slice(0, 8).map(selectBookListCover),
    ...shelves.slice(0, 10).flatMap((shelf) => shelf.covers),
  ];

  return urls.filter(Boolean);
}
