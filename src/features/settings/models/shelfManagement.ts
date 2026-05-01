import type {ScanShelfResult, ShelfBookType} from '@/features/library/models/types';

export const shelfBookTypeOptions: ShelfBookType[] = ['Novel', 'Manga', 'Comic'];

export interface ShelfListItem {
  id: string;
  name: string;
  bookType: ShelfBookType;
  watchedPath: string;
  uploadsPath: string;
  cover: string;
  covers: string[];
  count: number;
}

export interface CreateShelfFormValues {
  name: string;
  bookType: ShelfBookType;
  watchedPath: string;
  uploadsPath: string;
}

export const defaultCreateShelfFormValues: CreateShelfFormValues = {
  name: '',
  bookType: 'Novel',
  watchedPath: '',
  uploadsPath: './library/uploads',
};

export interface ScanFeedback {
  message: string;
  tone: 'danger' | 'muted' | 'success';
}

export function buildShelfUploadsPath(name: string) {
  const trimmedName = name.trim();

  if (!trimmedName) {
    return './library/uploads';
  }

  const pathSegment = trimmedName
    .normalize('NFKC')
    .replace(/[\\/:*?"<>|]+/g, ' ')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');

  if (!pathSegment) {
    return './library/uploads';
  }

  return `./library/uploads/${pathSegment}`;
}

export function isShelfScanSupported(bookType: ShelfBookType) {
  return bookType === 'Novel';
}

export function summarizeScanResults(results: ScanShelfResult[]) {
  return results.reduce(
    (summary, result) => ({
      duplicateFileCount: summary.duplicateFileCount + result.duplicateFileCount,
      errorCount: summary.errorCount + result.errors.length,
      importedBookCount: summary.importedBookCount + result.importedBookCount,
      missingFileCount: summary.missingFileCount + result.missingFileCount,
      scannedFileCount: summary.scannedFileCount + result.scannedFileCount,
      skippedFileCount: summary.skippedFileCount + result.skippedFileCount,
      unchangedFileCount: summary.unchangedFileCount + result.unchangedFileCount,
      updatedFileCount: summary.updatedFileCount + result.updatedFileCount,
    }),
    {
      duplicateFileCount: 0,
      errorCount: 0,
      importedBookCount: 0,
      missingFileCount: 0,
      scannedFileCount: 0,
      skippedFileCount: 0,
      unchangedFileCount: 0,
      updatedFileCount: 0,
    },
  );
}
