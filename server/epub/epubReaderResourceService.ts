import path from 'node:path';

import {getReaderZipArchive, getReaderZipArchiveVersion} from '../archive/readerZipArchiveCache.js';
import {getActiveBookFileByBookId} from '../books/bookFileRepository.js';
import {normalizeZipPath} from './epubXmlUtils.js';
import {ReaderResourceUnavailableError} from '../readerErrors.js';

export async function getReaderResource(bookId: string, resourcePath: string) {
  const activeBookFile = getActiveBookFileByBookId(bookId);

  if (!activeBookFile) {
    throw new ReaderResourceUnavailableError('Book resource not found.');
  }

  const zip = await getReaderZipArchive(activeBookFile);
  const normalizedResourcePath = normalizeZipPath(resourcePath);
  const file = zip.file(normalizedResourcePath);

  if (!file) {
    throw new ReaderResourceUnavailableError(`Book resource not found: ${normalizedResourcePath}`);
  }

  return {
    buffer: await file.async('nodebuffer'),
    contentVersion: getReaderZipArchiveVersion(activeBookFile),
    contentType: guessContentType(normalizedResourcePath),
    path: normalizedResourcePath,
  };
}

function guessContentType(resourcePath: string) {
  const extension = path.posix.extname(resourcePath).toLowerCase();

  switch (extension) {
    case '.avif':
      return 'image/avif';
    case '.gif':
      return 'image/gif';
    case '.jpeg':
    case '.jpg':
      return 'image/jpeg';
    case '.png':
      return 'image/png';
    case '.svg':
      return 'image/svg+xml';
    case '.webp':
      return 'image/webp';
    case '.otf':
      return 'font/otf';
    case '.ttf':
      return 'font/ttf';
    case '.woff':
      return 'font/woff';
    case '.woff2':
      return 'font/woff2';
    default:
      return 'application/octet-stream';
  }
}
