export interface ReadingTarget {
  chapterId: string;
  index: number;
  side?: 'left' | 'right';
}

export interface NavigationEntry extends ReadingTarget {
  title: string;
}

export interface SeriesBook {
  position?: number;
  id: string;
  title: string;
  coverThumbnail: string;
}

export interface SeriesMembership {
  key: string;
  name: string;
  position?: number;
}

// A manga collection has one catalog book. Its grid is keyed by that book's volume IDs.
export function mangaCollectionId(bookId: string) {
  return `manga:${bookId}`;
}

export function afterCurrent<T extends {id: string}>(items: readonly T[], id: string): T[] {
  const index = items.findIndex((item) => item.id === id);
  return index < 0 ? [] : [...items.slice(index + 1), ...items.slice(0, index)];
}
