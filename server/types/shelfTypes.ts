export const shelfBookTypes = ['NovelPublished', 'NovelWeb', 'Manga'] as const;

export type ShelfBookType = (typeof shelfBookTypes)[number];

export interface CreateShelfInput {
  name: string;
  bookType: ShelfBookType;
  watchedPath: string;
  uploadsPath: string;
}

export interface UpdateShelfInput extends CreateShelfInput {}

export interface ShelfRecord {
  id: string;
  name: string;
  bookType: ShelfBookType;
  watchedPath: string;
  uploadsPath: string;
  createdAt: string;
  updatedAt: string;
}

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

export interface ShelfScanResult {
  scannedFileCount: number;
  importedBookCount: number;
  updatedFileCount: number;
  unchangedFileCount: number;
  duplicateFileCount: number;
  missingFileCount: number;
  skippedFileCount: number;
  errors: string[];
}
