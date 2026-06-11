import type {BookFileSourceType} from './bookTypes.js';
import type {ShelfRecord} from './shelfTypes.js';

export interface CatalogLibraryBookRecord {
  id: string;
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
  progress?: number;
  chapter?: string;
  lastRead?: string;
  lastReadChapterId?: string;
  lastReadParagraphIndex?: number;
  lastReadParagraphOffsetPx?: number;
}

export interface CatalogBookRecord {
  id: string;
  shelfId: string;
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
  updatedAt: string;
}

export interface ShelfCollectionSummaryRecord {
  id: string;
  name: string;
  sourceType: BookFileSourceType;
  bookCount: number;
  cover: string;
  covers: string[];
}

export interface ShelfCollectionDetailRecord extends ShelfCollectionSummaryRecord {
  books: CatalogLibraryBookRecord[];
}

export interface CoverPreviewBatchPayload {
  covers: string[];
}

export interface RecentCatalogBookRecord extends CatalogBookRecord {
  added: string;
}

export interface ReadingBookRecord extends CatalogLibraryBookRecord {
  progress: number;
  chapter: string;
  lastRead: string;
  lastReadChapterId: string;
  lastReadParagraphIndex: number;
  lastReadParagraphOffsetPx: number;
}

export interface LibraryCatalogPayload {
  shelves: ShelfRecord[];
  shelfBooksByShelfId: Record<string, CatalogLibraryBookRecord[]>;
  shelfCollectionsByShelfId: Record<string, ShelfCollectionSummaryRecord[]>;
  shelfStandaloneBooksByShelfId: Record<string, CatalogLibraryBookRecord[]>;
  currentlyReading: ReadingBookRecord | null;
  favoriteBooksByShelfId: Record<string, CatalogLibraryBookRecord[]>;
  recentlyReading: ReadingBookRecord[];
  recentlyAdded: Array<{
    id: string;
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
    added: string;
  }>;
}
