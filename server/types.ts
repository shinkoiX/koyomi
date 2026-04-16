export const shelfBookTypes = ['Novel', 'Manga', 'Comic'] as const;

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
  storedPath: string;
}
