import fs from 'node:fs';
import path from 'node:path';

import JSZip from 'jszip';

import {getActiveBookFileByBookId} from '../books/bookFileRepository.js';
import {normalizeZipPath} from './epubXmlUtils.js';
import {resolveStoredShelfPath} from '../pathUtils.js';
import {ReaderResourceUnavailableError} from '../readerErrors.js';

export async function getReaderResource(bookId: string, resourcePath: string) {
  const activeBookFile = getActiveBookFileByBookId(bookId);

  if (!activeBookFile) {
    throw new ReaderResourceUnavailableError('Book resource not found.');
  }

  const zip = await JSZip.loadAsync(await fs.promises.readFile(resolveStoredShelfPath(activeBookFile.storedPath)));
  const normalizedResourcePath = normalizeZipPath(resourcePath);
  const file = zip.file(normalizedResourcePath);

  if (!file) {
    throw new ReaderResourceUnavailableError(`Book resource not found: ${normalizedResourcePath}`);
  }

  return {
    buffer: await file.async('nodebuffer'),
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
    default:
      return 'application/octet-stream';
  }
}
