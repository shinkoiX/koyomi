import {createHash} from 'node:crypto';
import path from 'node:path';

import {getAllowedShelfFileExtensions} from '../library/shelfFileCompatibility.js';
import type {BookFileSourceType} from '../types.js';

const mangaArchiveExtensions = new Set(getAllowedShelfFileExtensions('Manga'));

export function stripMangaArchiveExtension(fileName: string) {
  const extension = path.extname(fileName).toLowerCase();
  return mangaArchiveExtensions.has(extension) ? fileName.slice(0, -extension.length) : fileName;
}

export interface MangaBookFileDescriptor {
  bookFingerprint: string;
  bookKey: string;
  bookTitle: string;
  collectionName: string | null;
  relativePath: string;
  volumeTitle: string;
}

export function describeMangaBookFile(input: {
  absolutePath: string;
  rootPath: string;
  sourceType: BookFileSourceType;
}): MangaBookFileDescriptor | null {
  const relativePath = path.relative(input.rootPath, input.absolutePath);

  if (!relativePath || relativePath.startsWith('..') || path.isAbsolute(relativePath)) {
    return null;
  }

  const segments = relativePath.split(path.sep).filter(Boolean);
  const fileName = segments.at(-1);

  if (!fileName) {
    return null;
  }

  const volumeTitle = stripMangaArchiveExtension(fileName);
  const seriesSegments = segments.slice(0, -1);
  const bookKey = seriesSegments.length === 0
    ? `file:${volumeTitle}`
    : `folder:${seriesSegments.join('/')}`;
  const bookTitle = seriesSegments.at(-1) ?? volumeTitle;
  const collectionName = seriesSegments.length >= 2 ? seriesSegments[0] : null;
  const fingerprintInput = `${input.sourceType}:${bookKey}`;

  return {
    bookFingerprint: createHash('sha256').update(fingerprintInput).digest('hex'),
    bookKey,
    bookTitle,
    collectionName,
    relativePath: segments.join('/'),
    volumeTitle,
  };
}
