export interface ShelfCollection {
  id: string;
  title: string;
  cover: string;
  count: number;
}

export interface BookBase {
  id: string;
  title: string;
  author: string;
  cover: string;
  description?: string;
}

export interface LibraryBook extends BookBase {
  likes?: string;
  views?: string;
  avatar?: string;
  badge?: string;
}

export interface ReadingBook extends BookBase {
  progress: number;
  chapter: string;
  lastRead: string;
  likes?: string;
  views?: string;
}

export interface RecentBook extends BookBase {
  added: string;
}

export type SelectableBook = ReadingBook | LibraryBook | RecentBook;

export interface TocChapter {
  id: number;
  title: string;
  isActive: boolean;
}

export interface BookVolume {
  id: string;
  title: string;
  cover: string;
  chapters: number;
  progress: number;
}

export interface LibraryCatalog {
  shelves: ShelfCollection[];
  shelfBooks: LibraryBook[];
  recentlyAdded: RecentBook[];
  currentlyReading: ReadingBook;
  mockToc: TocChapter[];
  mockChapter: string[];
  bookVolumes: BookVolume[];
}

export type LibraryView = 'home' | 'shelf' | 'book';
