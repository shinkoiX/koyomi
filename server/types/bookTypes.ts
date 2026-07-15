export type BookFileSourceType = 'upload' | 'watch';

export interface BookRecord {
  id: string;
  shelfId: string;
  contentFingerprint: string;
  title: string;
  author: string;
  cover: string;
  coverThumbnail: string;
  description: string;
  publisher: string;
  language: string;
  publishedAt: string;
  isbn: string;
  serialUrl: string;
  serialStartedAt: string;
  serialUpdatedAt: string;
  subjects: string[];
  createdAt: string;
  updatedAt: string;
}

export interface BookFileRecord {
  id: string;
  bookId: string;
  shelfId: string;
  storedPath: string;
  sourceType: BookFileSourceType;
  fileName: string;
  fileSize: number;
  fileMtime: number;
  pageCount: number;
  contentFingerprint: string;
  isMissing: boolean;
  lastScannedAt: string;
  createdAt: string;
  updatedAt: string;
}
