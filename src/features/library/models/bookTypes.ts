import type {VolumeInfo} from '@shared/library/bookNavigation.js';
import type {ShelfBookType} from './shelfTypes';
import type {MangaVolumeCompletionScope} from './readerTypes';

export interface BookBase {
  volume?: VolumeInfo;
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
  isCompleted: boolean;
  isFavorite: boolean;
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

export interface BookCardActions {
  deletingBookId: string | null;
  onDownloadBook: (bookId: string) => void;
  onDeleteBook: (bookId: string, options: {deleteSourceFiles: boolean}) => Promise<void>;
  onToggleCompleted: (book: LibraryBook) => Promise<void>;
  onToggleFavorite: (book: LibraryBook) => Promise<void>;
  pendingCompletedBookIds: ReadonlySet<string>;
  pendingFavoriteBookIds: ReadonlySet<string>;
}

export interface MangaVolumeMutationActions {
  onClearCompleted: (
    bookId: string,
    volumeId: string,
    scope: MangaVolumeCompletionScope,
  ) => Promise<void>;
  onMarkCompleted: (
    bookId: string,
    volumeId: string,
    scope: MangaVolumeCompletionScope,
  ) => Promise<void>;
  onDownload: (bookId: string, volumeId: string) => void;
  pendingBookIds: ReadonlySet<string>;
}

export interface MangaVolumeItemActions {
  isPending: boolean;
  onClearThrough: (volumeId: string) => void;
  onDownload: (volumeId: string) => void;
  onMarkThrough: (volumeId: string) => void;
  onToggle: (volumeId: string) => void;
}

export type ShelfBooksByShelfId = Record<string, LibraryBook[]>;

export interface ReadingBook extends LibraryBook {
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
