import type {LibraryBook} from './bookTypes';

export const shelfBookTypes = ['NovelPublished', 'NovelWeb', 'Manga'] as const;

export type ShelfBookType = (typeof shelfBookTypes)[number];

export interface Shelf {
  id: string;
  name: string;
  bookType: ShelfBookType;
  watchedPath: string;
  uploadsPath: string;
  createdAt: string;
  updatedAt: string;
}

export interface ShelfCard {
  id: string;
  name: string;
  bookType: ShelfBookType;
  cover: string;
  covers: string[];
  count: number;
  hasCoverRotation: boolean;
}

export interface SettingsShelfCard extends ShelfCard {
  watchedPath: string;
  uploadsPath: string;
}

export interface CreateShelfRequest {
  name: string;
  bookType: ShelfBookType;
  watchedPath: string;
  uploadsPath: string;
}

export interface UpdateShelfRequest extends CreateShelfRequest {}

export interface ShelfDto extends Shelf {}

export interface DirectoryEntry {
  name: string;
  relativePath: string;
}

export interface DirectoryBrowseResult {
  currentPath: string;
  directories: DirectoryEntry[];
  parentPath: string | null;
}

export interface UploadedShelfFile {
  fileName: string;
  size: number;
  status: 'uploaded' | 'skipped';
  storedPath: string;
}

export interface UploadPreviewCandidate {
  contentHash: string;
  relativePath: string;
  size: number;
}

export interface UploadPreviewItem {
  relativePath: string;
  size: number;
  status: 'upload' | 'skip';
  storedPath: string;
}

export interface UploadPreviewPayload {
  items: UploadPreviewItem[];
}

export interface ChunkedUploadCreateInput {
  relativePath: string;
  size: number;
}

export interface ChunkedUploadSessionPayload {
  uploadId: string;
  chunkSizeBytes: number;
  chunkCount: number;
}

export interface ScanShelfResult {
  scannedFileCount: number;
  importedBookCount: number;
  updatedFileCount: number;
  unchangedFileCount: number;
  duplicateFileCount: number;
  missingFileCount: number;
  skippedFileCount: number;
  errors: string[];
}

export interface ShelfCollectionSummary {
  id: string;
  name: string;
  sourceType: 'upload' | 'watch';
  bookCount: number;
  cover: string;
  covers: string[];
}

export interface ShelfCollectionDetail extends ShelfCollectionSummary {
  books: LibraryBook[];
}

export interface CoverPreviewBatch {
  covers: string[];
}

export interface ShelfCoverCollage {
  cover: string;
  covers: string[];
}

export type ShelfCoverCollageVariant = 'portrait' | 'landscape';

export type ShelfCollectionsByShelfId = Record<string, ShelfCollectionSummary[]>;

export interface LibraryCollectionItem extends ShelfCollectionSummary {
  shelfId: string;
}
