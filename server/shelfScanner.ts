import {createHash} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

import type {Logger} from 'pino';

import {
  createBook,
  createBookFile,
  getBookByFingerprint,
  getBookFileByPath,
  listBookFilesByShelfId,
  markBookFileMissing,
  updateBookFileFromScan,
  updateBookFromScan,
} from './bookRepository.js';
import {scanEpubMetadata} from './epubMetadataScanner.js';
import {createLogger} from './logger.js';
import {isPathWithinDirectory, resolveStoredShelfPath, toClientPath} from './pathUtils.js';
import type {BookFileSourceType, ShelfRecord, ShelfScanResult} from './types.js';

export class UnsupportedShelfScanError extends Error {
  constructor() {
    super('Scanning is only available for Novel shelves in v1.');
    this.name = 'UnsupportedShelfScanError';
  }
}

interface ScanRoot {
  absolutePath: string;
  sourceType: BookFileSourceType;
}

const shelfScannerLogger = createLogger({component: 'shelfScanner'});

export async function scanShelf(shelf: ShelfRecord): Promise<ShelfScanResult> {
  if (shelf.bookType !== 'Novel') {
    throw new UnsupportedShelfScanError();
  }

  const scanRoots = getScanRoots(shelf);
  const logger = shelfScannerLogger.child({
    bookType: shelf.bookType,
    shelfId: shelf.id,
  });
  const encounteredPaths = new Set<string>();
  const seenFilePaths = new Set<string>();
  const existingBookFiles = listBookFilesByShelfId(shelf.id);
  const startedAt = process.hrtime.bigint();
  const result: ShelfScanResult = {
    duplicateFileCount: 0,
    errors: [],
    importedBookCount: 0,
    missingFileCount: 0,
    scannedFileCount: 0,
    skippedFileCount: 0,
    updatedFileCount: 0,
  };

  logger.info(
    {
      scanRoots: scanRoots.map((scanRoot) => ({
        absolutePath: scanRoot.absolutePath,
        sourceType: scanRoot.sourceType,
      })),
    },
    'Started shelf scan',
  );

  try {
    for (const scanRoot of scanRoots) {
      if (!fs.existsSync(scanRoot.absolutePath)) {
        logger.warn(
          {
            scanRoot: scanRoot.absolutePath,
            sourceType: scanRoot.sourceType,
          },
          'Scan root does not exist; skipping',
        );
        continue;
      }

      const rootStat = fs.statSync(scanRoot.absolutePath);

      if (!rootStat.isDirectory()) {
        result.errors.push(`${toClientPath(scanRoot.absolutePath)} is not a directory.`);
        logger.warn(
          {
            scanRoot: scanRoot.absolutePath,
            sourceType: scanRoot.sourceType,
          },
          'Scan root is not a directory; skipping',
        );
        continue;
      }

      const files = collectSupportedFiles(scanRoot.absolutePath, seenFilePaths, result);

      for (const absolutePath of files) {
        const storedPath = toClientPath(absolutePath);
        const sourceType = resolveSourceType(scanRoots, absolutePath);

        encounteredPaths.add(storedPath);
        result.scannedFileCount += 1;

        try {
          const fileStat = await fs.promises.stat(absolutePath);
          const contentFingerprint = await hashFile(absolutePath);
          const fallbackMetadata = buildFallbackBookMetadata(path.parse(absolutePath).name, contentFingerprint);
          const metadata = await scanBookMetadata({
            absolutePath,
            contentFingerprint,
            fallbackMetadata,
            logger,
            result,
            storedPath,
          });
          const scannedAt = new Date().toISOString();
          let book = getBookByFingerprint(shelf.id, contentFingerprint);
          const bookExisted = book !== null;
          const existingBookFile = getBookFileByPath(shelf.id, storedPath);

          if (!book) {
            book = createBook({
              author: metadata.author,
              contentFingerprint,
              cover: metadata.cover,
              coverThumbnail: metadata.coverThumbnail,
              description: metadata.description,
              publisher: metadata.publisher,
              language: metadata.language,
              publishedAt: metadata.publishedAt,
              isbn: metadata.isbn,
              subjects: metadata.subjects,
              shelfId: shelf.id,
              title: metadata.title,
            });
            result.importedBookCount += 1;
          } else {
            updateBookFromScan(book.id, metadata);
          }

          if (existingBookFile) {
            updateBookFileFromScan(existingBookFile.id, {
              bookId: book.id,
              contentFingerprint,
              fileMtime: Math.trunc(fileStat.mtimeMs),
              fileName: path.basename(absolutePath),
              fileSize: fileStat.size,
              lastScannedAt: scannedAt,
              sourceType,
            });
            result.updatedFileCount += 1;
          } else {
            createBookFile({
              bookId: book.id,
              contentFingerprint,
              fileMtime: Math.trunc(fileStat.mtimeMs),
              fileName: path.basename(absolutePath),
              fileSize: fileStat.size,
              lastScannedAt: scannedAt,
              shelfId: shelf.id,
              sourceType,
              storedPath,
            });

            if (bookExisted) {
              result.duplicateFileCount += 1;
            }
          }
        } catch (error) {
          result.errors.push(`Failed to scan ${storedPath}: ${getErrorMessage(error)}`);
          logger.warn(
            {
              absolutePath,
              err: error,
              sourceType,
              storedPath,
            },
            'Failed to scan shelf file',
          );
        }
      }
    }

    const scanTimestamp = new Date().toISOString();

    for (const bookFile of existingBookFiles) {
      if (!isManagedByScanRoots(scanRoots, bookFile.storedPath) || encounteredPaths.has(bookFile.storedPath)) {
        continue;
      }

      if (!bookFile.isMissing) {
        result.missingFileCount += 1;
        logger.warn({storedPath: bookFile.storedPath}, 'Marked scanned file as missing');
      }

      markBookFileMissing(bookFile.id, scanTimestamp);
    }

    logger.info(
      {
        durationMs: Number(process.hrtime.bigint() - startedAt) / 1_000_000,
        duplicateFileCount: result.duplicateFileCount,
        errorCount: result.errors.length,
        importedBookCount: result.importedBookCount,
        missingFileCount: result.missingFileCount,
        scannedFileCount: result.scannedFileCount,
        skippedFileCount: result.skippedFileCount,
        updatedFileCount: result.updatedFileCount,
      },
      'Finished shelf scan',
    );

    return result;
  } catch (error) {
    logger.error(
      {
        durationMs: Number(process.hrtime.bigint() - startedAt) / 1_000_000,
        err: error,
      },
      'Shelf scan failed',
    );
    throw error;
  }
}

function collectSupportedFiles(
  directoryPath: string,
  seenFilePaths: Set<string>,
  result: ShelfScanResult,
): string[] {
  const files: string[] = [];
  const entries = fs.readdirSync(directoryPath, {withFileTypes: true});

  for (const entry of entries) {
    const absolutePath = path.join(directoryPath, entry.name);

    if (entry.isDirectory()) {
      files.push(...collectSupportedFiles(absolutePath, seenFilePaths, result));
      continue;
    }

    if (!entry.isFile()) {
      continue;
    }

    const resolvedPath = path.resolve(absolutePath);

    if (seenFilePaths.has(resolvedPath)) {
      continue;
    }

    seenFilePaths.add(resolvedPath);

    if (path.extname(entry.name).toLowerCase() !== '.epub') {
      result.skippedFileCount += 1;
      continue;
    }

    files.push(resolvedPath);
  }

  return files;
}

function getScanRoots(shelf: ShelfRecord) {
  const roots: ScanRoot[] = [];
  const uploadsPath = resolveStoredShelfPath(shelf.uploadsPath);
  const watchedPath = shelf.watchedPath ? resolveStoredShelfPath(shelf.watchedPath) : null;

  roots.push({absolutePath: uploadsPath, sourceType: 'upload'});

  if (watchedPath && watchedPath !== uploadsPath) {
    roots.push({absolutePath: watchedPath, sourceType: 'watch'});
  }

  return roots;
}

function resolveSourceType(scanRoots: ScanRoot[], absolutePath: string): BookFileSourceType {
  const uploadsRoot = scanRoots.find((root) => root.sourceType === 'upload');

  if (uploadsRoot && isPathWithinDirectory(uploadsRoot.absolutePath, absolutePath)) {
    return 'upload';
  }

  return 'watch';
}

function isManagedByScanRoots(scanRoots: ScanRoot[], storedPath: string) {
  const absolutePath = resolveStoredShelfPath(storedPath);
  return scanRoots.some((root) => isPathWithinDirectory(root.absolutePath, absolutePath));
}

async function scanBookMetadata(input: {
  absolutePath: string;
  storedPath: string;
  contentFingerprint: string;
  fallbackMetadata: ReturnType<typeof buildFallbackBookMetadata>;
  logger: Logger;
  result: ShelfScanResult;
}) {
  try {
    return await scanEpubMetadata({
      contentFingerprint: input.contentFingerprint,
      fallbackTitle: input.fallbackMetadata.title,
      filePath: input.absolutePath,
      logger: input.logger.child({
        absolutePath: input.absolutePath,
        contentFingerprint: input.contentFingerprint,
        storedPath: input.storedPath,
      }),
    });
  } catch (error) {
    input.result.errors.push(`Failed to read metadata for ${input.storedPath}: ${getErrorMessage(error)}`);
    input.logger.warn(
      {
        absolutePath: input.absolutePath,
        err: error,
        fallbackTitle: input.fallbackMetadata.title,
        storedPath: input.storedPath,
      },
      'Failed to read EPUB metadata; using fallback metadata',
    );
    return input.fallbackMetadata;
  }
}

function buildFallbackBookMetadata(fileStem: string, contentFingerprint: string) {
  return {
    author: '',
    cover: '',
    coverThumbnail: '',
    description: '',
    publisher: '',
    language: '',
    publishedAt: '',
    isbn: '',
    subjects: [],
    title: fileStem,
  };
}

function hashFile(filePath: string) {
  return new Promise<string>((resolve, reject) => {
    const hash = createHash('sha256');
    const stream = fs.createReadStream(filePath);

    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('end', () => resolve(hash.digest('hex')));
    stream.on('error', reject);
  });
}

function getErrorMessage(error: unknown) {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  return 'Unknown scan failure.';
}
