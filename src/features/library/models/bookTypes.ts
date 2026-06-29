import type {ShelfBookType} from './shelfTypes';

export interface BookBase {
  id: string;
  shelfId: string;
  bookType: ShelfBookType;
  title: string;
  author: string;
  cover: string;
  coverThumbnail?: string;
  description?: string;
  publisher?: string;
  language?: string;
  publishedAt?: string;
  isbn?: string;
  serialUrl?: string;
  serialStartedAt?: string;
  serialUpdatedAt?: string;
  subjects?: string[];
}

export interface LibraryBook extends BookBase {
  likes?: string;
  views?: string;
  avatar?: string;
  badge?: string;
  progress?: number;
  chapter?: string;
  lastRead?: string;
  lastReadChapterId?: string;
  lastReadParagraphIndex?: number;
  lastReadParagraphOffsetPx?: number;
}

export type ShelfBooksByShelfId = Record<string, LibraryBook[]>;

export interface ReadingBook extends BookBase {
  progress: number;
  chapter: string;
  lastRead: string;
  lastReadChapterId: string;
  lastReadParagraphIndex: number;
  lastReadParagraphOffsetPx: number;
  likes?: string;
  views?: string;
}

export interface RecentBook extends BookBase {
  added: string;
}

export type SelectableBook = ReadingBook | LibraryBook | RecentBook;

export type BookSearchResult = LibraryBook;

export type LibraryView = 'home' | 'shelf' | 'book';
