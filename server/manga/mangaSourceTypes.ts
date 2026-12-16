import path from 'node:path';

import type {ScannedBookMetadata} from '../scanning/scannedBookMetadata.js';

export const mangaImageExtensions = new Set([
  '.avif',
  '.bmp',
  '.gif',
  '.jpeg',
  '.jpg',
  '.png',
  '.tif',
  '.tiff',
  '.webp',
]);

export type MangaFormatKind = 'directory' | 'zip' | 'rar' | '7z' | 'epub' | 'pdf';

export interface MangaPageEntry {
  extension: string;
  height?: number;
  name: string;
  readBuffer(): Promise<Buffer>;
  width?: number;
}

export interface MangaVolumeSource {
  metadata?: Partial<ScannedBookMetadata>;
  pages: MangaPageEntry[];
  release?: () => void;
}

export function isMangaImagePath(entryPath: string) {
  const normalizedPath = entryPath.replace(/\\/g, '/');
  const segments = normalizedPath.split('/').filter(Boolean);

  if (segments.length === 0) {
    return false;
  }

  if (segments.some((segment) => segment === '__MACOSX' || segment.startsWith('._'))) {
    return false;
  }

  const extension = path.posix.extname(normalizedPath).toLowerCase();
  return mangaImageExtensions.has(extension);
}
