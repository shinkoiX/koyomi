import fs from 'node:fs';
import path from 'node:path';

import sanitizeFilename from 'sanitize-filename';
import yazl from 'yazl';

import {resolveAllowedStoredLibraryPath} from '../library/libraryPathPolicy.js';
import {listDirectoryMangaImagePaths} from '../manga/sources/directoryMangaSource.js';
import {getBookById} from './bookRepository.js';
import {getBookFileById, listBookFilesByBookId} from './bookFileRepository.js';

export class BookDownloadNotFoundError extends Error {
  constructor() {
    super('Book download is unavailable.');
    this.name = 'BookDownloadNotFoundError';
  }
}

export interface BookDownloadItem {
  absolutePath: string;
  fileName: string;
  isDirectory: boolean;
}

export function getBookDownload(bookId: string) {
  const book = getBookById(bookId);
  const bookFiles = listBookFilesByBookId(bookId)
    .filter((bookFile) => !bookFile.isMissing)
    .sort((left, right) => left.fileName.localeCompare(right.fileName));

  if (!book || bookFiles.length === 0) {
    throw new BookDownloadNotFoundError();
  }

  const files: BookDownloadItem[] = bookFiles.map((bookFile) => {
    const absolutePath = resolveAllowedStoredLibraryPath(bookFile.storedPath);
    const isDirectory = isExistingDirectory(absolutePath);

    return {
      absolutePath,
      fileName: bookFile.fileName,
      isDirectory,
    };
  });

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

  const absolutePath = resolveAllowedStoredLibraryPath(bookFile.storedPath);
  const isDirectory = isExistingDirectory(absolutePath);

  return {
    absolutePath,
    archiveFileName: `${sanitizeFilename(bookFile.fileName) || 'volume'}.cbz`,
    fileName: bookFile.fileName,
    isDirectory,
  };
}

export function createBookDownloadArchive(download: ReturnType<typeof getBookDownload>) {
  const zip = new yazl.ZipFile();

  for (const file of download.files) {
    if (file.isDirectory) {
      for (const imagePath of listDirectoryMangaImagePaths(file.absolutePath)) {
        zip.addFile(imagePath, `${file.fileName}/${path.basename(imagePath)}`, {compress: false});
      }
      continue;
    }

    zip.addFile(file.absolutePath, file.fileName);
  }

  zip.end();
  return zip.outputStream;
}

export function createDirectoryVolumeDownloadArchive(directoryPath: string) {
  const zip = new yazl.ZipFile();

  for (const imagePath of listDirectoryMangaImagePaths(directoryPath)) {
    zip.addFile(imagePath, path.basename(imagePath), {compress: false});
  }

  zip.end();
  return zip.outputStream;
}

function isExistingDirectory(targetPath: string) {
  try {
    return fs.statSync(targetPath).isDirectory();
  } catch {
    return false;
  }
}

function withUniqueFileNames(files: BookDownloadItem[]) {
  const usedFileNames = new Set<string>();

  return files.map((file) => {
    const extension = file.isDirectory ? '' : path.extname(file.fileName);
    const baseName = extension ? path.basename(file.fileName, extension) : file.fileName;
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
