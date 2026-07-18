import path from 'node:path';

import sanitizeFilename from 'sanitize-filename';
import yazl from 'yazl';

import {resolveAllowedStoredLibraryPath} from '../library/libraryPathPolicy.js';
import {getBookById} from './bookRepository.js';
import {getBookFileById, listBookFilesByBookId} from './bookFileRepository.js';

export class BookDownloadNotFoundError extends Error {
  constructor() {
    super('Book download is unavailable.');
    this.name = 'BookDownloadNotFoundError';
  }
}

export function getBookDownload(bookId: string) {
  const book = getBookById(bookId);
  const bookFiles = listBookFilesByBookId(bookId)
    .filter((bookFile) => !bookFile.isMissing)
    .sort((left, right) => left.fileName.localeCompare(right.fileName));

  if (!book || bookFiles.length === 0) {
    throw new BookDownloadNotFoundError();
  }

  const files = bookFiles.map((bookFile) => ({
    absolutePath: resolveAllowedStoredLibraryPath(bookFile.storedPath),
    fileName: bookFile.fileName,
  }));

  return {
    archiveFileName: `${sanitizeFilename(book.title) || 'book'}.zip`,
    files: withUniqueFileNames(files),
  };
}

export function getMangaVolumeDownload(bookId: string, volumeId: string) {
  const bookFile = getBookFileById(volumeId);

  if (!bookFile || bookFile.bookId !== bookId || bookFile.isMissing) {
    throw new BookDownloadNotFoundError();
  }

  return {
    absolutePath: resolveAllowedStoredLibraryPath(bookFile.storedPath),
    fileName: bookFile.fileName,
  };
}

export function createBookDownloadArchive(download: ReturnType<typeof getBookDownload>) {
  const zip = new yazl.ZipFile();

  for (const file of download.files) {
    zip.addFile(file.absolutePath, file.fileName);
  }

  zip.end();
  return zip.outputStream;
}

function withUniqueFileNames(files: Array<{absolutePath: string; fileName: string}>) {
  const usedFileNames = new Set<string>();

  return files.map((file) => {
    const extension = path.extname(file.fileName);
    const baseName = path.basename(file.fileName, extension);
    let fileName = file.fileName;
    let suffix = 2;

    while (usedFileNames.has(fileName)) {
      fileName = `${baseName} (${suffix})${extension}`;
      suffix += 1;
    }

    usedFileNames.add(fileName);
    return {...file, fileName};
  });
}
