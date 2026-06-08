import fs from 'node:fs';

import type {Logger} from 'pino';

import {broadcastCatalogChanged} from '../catalog/catalogEvents.js';
import {
  listBooksByShelfId,
} from '../books/bookRepository.js';
import {
  listBookFilesByShelfId,
  markBookFileMissing,
} from '../books/bookFileRepository.js';
import {createLogger} from '../logger.js';
import {isPathWithinDirectory, resolveStoredShelfPath, toClientPath} from '../pathUtils.js';
import {applyPreparedScanResult} from './shelfScanMerge.js';
import {
  collectSupportedFiles,
  prepareFileScans,
  resolveScanConcurrency,
  type FileScanCandidate,
} from './shelfScanPreparation.js';
import type {BookFileRecord, BookFileSourceType, BookRecord, ShelfRecord, ShelfScanResult} from '../types.js';

export class UnsupportedShelfScanError extends Error {
  constructor() {
    super('Scanning is only available for published and web novel shelves in this version.');
    this.name = 'UnsupportedShelfScanError';
  }
}

interface ScanRoot {
  absolutePath: string;
  sourceType: BookFileSourceType;
}

const shelfScannerLogger = createLogger({component: 'shelfScanner'});
const scanConcurrency = resolveScanConcurrency(process.env.SCAN_CONCURRENCY);

export async function scanShelf(shelf: ShelfRecord): Promise<ShelfScanResult> {
  if (shelf.bookType !== 'NovelPublished' && shelf.bookType !== 'NovelWeb') {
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
  const existingBookFilesByStoredPath = new Map(
    existingBookFiles.map((bookFile) => [bookFile.storedPath, bookFile]),
  );
  const existingBooksById = new Map(
    listBooksByShelfId(shelf.id).map((book) => [book.id, book]),
  );
  const booksByFingerprint = new Map(
    Array.from(existingBooksById.values()).map((book) => [book.contentFingerprint, book]),
  );
  const startedAt = process.hrtime.bigint();
  const result: ShelfScanResult = {
    duplicateFileCount: 0,
    errors: [],
    importedBookCount: 0,
    missingFileCount: 0,
    scannedFileCount: 0,
    skippedFileCount: 0,
    unchangedFileCount: 0,
    updatedFileCount: 0,
  };

  logger.info(
    {
      concurrency: scanConcurrency,
      scanRoots: scanRoots.map((scanRoot) => ({
        absolutePath: scanRoot.absolutePath,
        sourceType: scanRoot.sourceType,
      })),
    },
    'Started shelf scan',
  );

  try {
    const candidates: FileScanCandidate[] = [];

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

      const files = collectSupportedFiles(scanRoot.absolutePath, seenFilePaths);
      result.skippedFileCount += files.skippedFileCount;

      for (const absolutePath of files.files) {
        const storedPath = toClientPath(absolutePath);
        const sourceType = resolveSourceType(scanRoots, absolutePath);
        const existingBookFile = existingBookFilesByStoredPath.get(storedPath) ?? null;

        encounteredPaths.add(storedPath);
        result.scannedFileCount += 1;
        candidates.push({
          absolutePath,
          existingBookFile,
          shouldRescanMetadata: shouldRescanExistingMetadata(shelf, existingBookFile, existingBooksById),
          sourceType,
          storedPath,
        });
      }
    }

    const preparedScanResults = await prepareFileScans({
      candidates,
      concurrency: scanConcurrency,
      logger,
    });

    for (const preparedScanResult of preparedScanResults) {
      result.errors.push(...preparedScanResult.errorMessages);

      if (preparedScanResult.kind === 'unchanged') {
        result.unchangedFileCount += 1;
        continue;
      }

      if (preparedScanResult.kind === 'error') {
        logger.warn(
          {
            absolutePath: preparedScanResult.absolutePath,
            err: preparedScanResult.error,
            sourceType: preparedScanResult.sourceType,
            storedPath: preparedScanResult.storedPath,
          },
          'Failed to scan shelf file',
        );
        continue;
      }

      applyPreparedScanResult({
        booksByFingerprint,
        existingBookFilesByStoredPath,
        logger,
        preparedScanResult,
        result,
        shelf,
      });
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
        unchangedFileCount: result.unchangedFileCount,
        updatedFileCount: result.updatedFileCount,
      },
      'Finished shelf scan',
    );

    broadcastCatalogChanged({shelfId: shelf.id});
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

function shouldRescanExistingMetadata(
  shelf: ShelfRecord,
  existingBookFile: BookFileRecord | null,
  existingBooksById: Map<string, BookRecord>,
) {
  if (shelf.bookType !== 'NovelWeb' || !existingBookFile) {
    return false;
  }

  const existingBook = existingBooksById.get(existingBookFile.bookId);

  return Boolean(existingBook && !existingBook.serialUrl);
}

function isManagedByScanRoots(scanRoots: ScanRoot[], storedPath: string) {
  const absolutePath = resolveStoredShelfPath(storedPath);
  return scanRoots.some((root) => isPathWithinDirectory(root.absolutePath, absolutePath));
}
