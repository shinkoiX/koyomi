import type {BookFileSourceType} from './bookTypes.js';
import type {ShelfRecord} from './shelfTypes.js';

export interface CatalogLibraryBookRecord {
  id: string;
  shelfId: string;
  bookType: ShelfRecord['bookType'];
  isCompleted: boolean;
  isFavorite: boolean;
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
  bookType: ShelfRecord['bookType'];
  isCompleted: boolean;
  isFavorite: boolean;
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

export interface ShelfCoverCollagePayload {
  cover: string;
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
    shelfId: string;
    bookType: ShelfRecord['bookType'];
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

export interface ShelfCardRecord {
  id: string;
  name: string;
  bookType: ShelfRecord['bookType'];
  cover: string;
  covers: string[];
  count: number;
  hasCoverRotation: boolean;
}

export interface HomeCatalogPayload {
  shelves: ShelfCardRecord[];
  currentlyReading: ReadingBookRecord | null;
  recentlyReading: ReadingBookRecord[];
  recentlyAdded: RecentCatalogBookRecord[];
}

export interface PaginatedCatalogPayload<T> {
  items: T[];
  totalCount: number;
  offset: number;
  limit: number;
  hasMore: boolean;
}

export interface LibraryCollectionCatalogItem {
  type: 'collection';
  collection: ShelfCollectionSummaryRecord & {shelfId: string};
}

export interface LibraryBookCatalogItem {
  type: 'book';
  book: CatalogLibraryBookRecord;
}

export type LibraryCatalogItem = LibraryCollectionCatalogItem | LibraryBookCatalogItem;

export interface ShelfCatalogPayload {
  shelf: ShelfRecord;
  collections: ShelfCollectionSummaryRecord[];
  books: PaginatedCatalogPayload<CatalogLibraryBookRecord>;
  totalBookCount: number;
}

export interface BookDetailPayload {
  book: CatalogLibraryBookRecord;
}
