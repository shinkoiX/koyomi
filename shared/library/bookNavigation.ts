export interface ReadingTarget {
  chapterId: string;
  index: number;
  side?: 'left' | 'right';
}

export interface NavigationEntry extends ReadingTarget {
  title: string;
}

export interface VolumeInfo {
  number?: number;
  title?: string;
  subtitle?: string;
}

export interface SeriesBook {
  volume?: VolumeInfo;
  position?: number;
  id: string;
  title: string;
  coverThumbnail: string;
}

export interface NextSeriesBook {
  id: string;
  title: string;
  volume?: VolumeInfo;
  resumeChapterTitle?: string;
  sourceRevision: string;
  contentRevision: string;
  isCompleted: boolean;
  progress: {
    bookId: string;
    contentRevision: string;
    chapterId: string;
    chapterTitle: string;
    paragraphIndex: number;
    paragraphOffsetPx: number;
    chapterProgress: number;
    bookProgress: number;
    updatedAt: string;
  } | null;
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

export interface SeriesSelection<T> {
  items: T[];
  currentIndex: number;
}

export function selectSeries<T extends {id: string}>(items: T[], id: string): SeriesSelection<T> | undefined {
  const currentIndex = items.findIndex((item) => item.id === id);
  if (items.length > 1 && currentIndex >= 0) return {items, currentIndex};
}

export function seriesDirection(previous: SeriesSelection<{id: string}> | undefined, targetId: string) {
  if (!previous || previous.items[previous.currentIndex].id === targetId) return 0;
  const nextIndex = previous.items.findIndex((item) => item.id === targetId);
  return nextIndex < 0 ? 0 : Math.sign(nextIndex - previous.currentIndex);
}
