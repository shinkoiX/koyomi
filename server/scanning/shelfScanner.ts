import fs from 'node:fs';

import type {Logger} from 'pino';

import {broadcastCatalogChanged} from '../catalog/catalogEvents.js';
import {
  deleteOrphanedBooksByShelfId,
  listBooksByShelfId,
} from '../books/bookRepository.js';
import {
  deleteBookFile,
  listBookFilesByShelfId,
  markBookFileMissing,
} from '../books/bookFileRepository.js';
import {getAllowedShelfFileExtensions} from '../library/shelfFileCompatibility.js';
import {resolveAllowedStoredLibraryPath} from '../library/libraryPathPolicy.js';
import {createLogger} from '../logger.js';
import {describeMangaBookFile, type MangaBookFileDescriptor} from '../manga/mangaBookGrouping.js';
import {
  resetMangaVolumeCompletion,
  synchronizeMangaBookCompletion,
} from '../manga/mangaVolumeCompletionService.js';
import {isPathWithinDirectory, resolveStoredShelfPath, toClientPath} from '../pathUtils.js';
import {compareNaturalText} from '../sortUtils.js';
import {scanBookCompanions} from './scanBookCompanions.js';
import {reconcileScannedMangaProgress} from './scannedMangaProgress.js';
import {applyPreparedScanResult} from './shelfScanMerge.js';
import {
  collectSupportedFiles,
  prepareFileScans,
  resolveScanConcurrency,
  type FileScanCandidate,
} from './shelfScanPreparation.js';
import type {BookFileRecord, BookFileSourceType, BookRecord, ShelfRecord, ShelfScanResult} from '../types.js';

interface ScanRoot {
  absolutePath: string;
  sourceType: BookFileSourceType;
}

interface PendingFileScanCandidate {
  absolutePath: string;
  existingBookFile: BookFileRecord | null;
  mangaDescriptor: MangaBookFileDescriptor | null;
  sourceType: BookFileSourceType;
  storedPath: string;
}

const shelfScannerLogger = createLogger({component: 'shelfScanner'});
const scanConcurrency = resolveScanConcurrency(process.env.SCAN_CONCURRENCY);

export function pruneOutOfScopeShelfBookFiles(shelf: ShelfRecord) {
  const scanRoots = getScanRoots(shelf);
  const existingBookFiles = listBookFilesByShelfId(shelf.id);
  const affectedBookIds = new Set<string>();
  let deletedFileCount = 0;

  for (const bookFile of existingBookFiles) {
    if (isManagedByScanRoots(scanRoots, bookFile.storedPath)) {
      continue;
    }

    deleteBookFile(bookFile.id);
    affectedBookIds.add(bookFile.bookId);
    deletedFileCount += 1;
  }

  const deletedBookCount = deletedFileCount > 0
    ? deleteOrphanedBooksByShelfId(shelf.id)
    : 0;

  if (shelf.bookType === 'Manga' && affectedBookIds.size > 0) {
    reconcileScannedMangaProgress(existingBookFiles, affectedBookIds);
    const survivingBookIds = new Set(listBooksByShelfId(shelf.id).map((book) => book.id));

    for (const bookId of affectedBookIds) {
      if (survivingBookIds.has(bookId)) {
        synchronizeMangaBookCompletion(bookId);
      }
    }
  }

  return {
    deletedBookCount,
    deletedFileCount,
  };
}

export async function scanShelf(shelf: ShelfRecord): Promise<ShelfScanResult> {
  const scanRoots = getScanRoots(shelf);
  const supportedExtensions = getAllowedShelfFileExtensions(shelf.bookType);
  const logger = shelfScannerLogger.child({
    bookType: shelf.bookType,
    shelfId: shelf.id,
  });
  const pruned = pruneOutOfScopeShelfBookFiles(shelf);

  if (pruned.deletedFileCount > 0 || pruned.deletedBookCount > 0) {
    logger.info(
      {
        deletedBookCount: pruned.deletedBookCount,
        deletedFileCount: pruned.deletedFileCount,
      },
      'Pruned out-of-scope shelf metadata before scan',
    );
  }

  const encounteredPaths = new Set<string>();
  const seenFilePaths = new Set<string>();
  const scannedRoots: ScanRoot[] = [];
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
    const pendingCandidates: PendingFileScanCandidate[] = [];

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

      scannedRoots.push(scanRoot);
      const files = collectSupportedFiles(scanRoot.absolutePath, seenFilePaths, supportedExtensions, {
        includeMangaDirectories: shelf.bookType === 'Manga',
      });
      result.skippedFileCount += files.skippedFileCount;

      for (const absolutePath of files.files) {
        const storedPath = toClientPath(absolutePath);
        const sourceType = resolveSourceType(scanRoots, absolutePath);
        const sourceRootPath = getSourceRootPath(scanRoots, sourceType);
        const existingBookFile = existingBookFilesByStoredPath.get(storedPath) ?? null;
        const mangaDescriptor = shelf.bookType === 'Manga'
          ? describeMangaBookFile({absolutePath, rootPath: sourceRootPath, sourceType})
          : null;

        encounteredPaths.add(storedPath);
        result.scannedFileCount += 1;
        pendingCandidates.push({
          absolutePath,
          existingBookFile,
          mangaDescriptor,
          sourceType,
          storedPath,
        });
      }
    }

    const primaryMangaStoredPaths = getPrimaryMangaStoredPaths(pendingCandidates);
    const candidates: FileScanCandidate[] = pendingCandidates.map((candidate) => ({
      absolutePath: candidate.absolutePath,
      bookFingerprint: candidate.mangaDescriptor?.bookFingerprint,
      bookTitle: candidate.mangaDescriptor?.bookTitle,
      bookType: shelf.bookType,
      existingBookFile: candidate.existingBookFile,
      shouldExtractMangaCover: shelf.bookType === 'Manga',
      shouldRescanMetadata: shouldRescanExistingBookFile(shelf, candidate.existingBookFile, existingBooksById),
      shouldUpdateBookMetadata: shelf.bookType !== 'Manga' || primaryMangaStoredPaths.has(candidate.storedPath),
      sourceType: candidate.sourceType,
      storedPath: candidate.storedPath,
    }));

    const preparedScanResults = await prepareFileScans({
      candidates,
      concurrency: scanConcurrency,
      logger,
    });

    const changedMangaBooks = new Set<string>();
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

      const appliedScanResult = applyPreparedScanResult({
        booksByFingerprint,
        existingBookFilesByStoredPath,
        logger,
        preparedScanResult,
        result,
        shelf,
      });

      if (shelf.bookType === 'Manga' && preparedScanResult.existingBookFile) {
        changedMangaBooks.add(preparedScanResult.existingBookFile.bookId);
      }
      if (appliedScanResult?.mangaContentChange) {
        changedMangaBooks.add(appliedScanResult.mangaContentChange.bookId);
        resetMangaVolumeCompletion(
          appliedScanResult.mangaContentChange.bookId,
          appliedScanResult.mangaContentChange.volumeId,
        );

        if (appliedScanResult.mangaContentChange.previousBookId !== appliedScanResult.mangaContentChange.bookId) {
          synchronizeMangaBookCompletion(appliedScanResult.mangaContentChange.previousBookId);
        }
      }
    }

    const scanTimestamp = new Date().toISOString();

    for (const bookFile of existingBookFiles) {
      if (!isManagedByScanRoots(scannedRoots, bookFile.storedPath) || encounteredPaths.has(bookFile.storedPath)) {
        continue;
      }

      if (!bookFile.isMissing) {
        result.missingFileCount += 1;
        logger.warn({storedPath: bookFile.storedPath}, 'Marked scanned file as missing');
      }

      markBookFileMissing(bookFile.id, scanTimestamp);

      if (shelf.bookType === 'Manga') {
        if (!bookFile.isMissing) changedMangaBooks.add(bookFile.bookId);
        synchronizeMangaBookCompletion(bookFile.bookId);
      }
    }

    await scanBookCompanions(shelf, new Map(preparedScanResults.flatMap((entry) =>
      entry.kind === 'scanned' ? [[entry.storedPath, entry.metadata.embedded ?? {}] as const] : [],
    )), encounteredPaths, seenFilePaths, result.errors);
    reconcileScannedMangaProgress(existingBookFiles, changedMangaBooks);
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
  const uploadsPath = resolveAllowedStoredLibraryPath(shelf.uploadsPath);
  const watchedPath = shelf.watchedPath ? resolveAllowedStoredLibraryPath(shelf.watchedPath) : null;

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

function getSourceRootPath(scanRoots: ScanRoot[], sourceType: BookFileSourceType) {
  return scanRoots.find((root) => root.sourceType === sourceType)?.absolutePath ?? scanRoots[0].absolutePath;
}

function getPrimaryMangaStoredPaths(candidates: PendingFileScanCandidate[]) {
  const primaryPaths = new Set<string>();
  const candidatesByBookFingerprint = new Map<string, PendingFileScanCandidate[]>();

  for (const candidate of candidates) {
    if (!candidate.mangaDescriptor) {
      continue;
    }

    const entries = candidatesByBookFingerprint.get(candidate.mangaDescriptor.bookFingerprint) ?? [];
    entries.push(candidate);
    candidatesByBookFingerprint.set(candidate.mangaDescriptor.bookFingerprint, entries);
  }

  for (const entries of candidatesByBookFingerprint.values()) {
    entries.sort((left, right) => {
      const leftDescriptor = left.mangaDescriptor;
      const rightDescriptor = right.mangaDescriptor;

      if (!leftDescriptor || !rightDescriptor) {
        return 0;
      }

      return compareNaturalText(leftDescriptor.volumeTitle, rightDescriptor.volumeTitle)
        || compareNaturalText(leftDescriptor.relativePath, rightDescriptor.relativePath);
    });

    const [primaryCandidate] = entries;

    if (primaryCandidate) {
      primaryPaths.add(primaryCandidate.storedPath);
    }
  }

  return primaryPaths;
}

function shouldRescanExistingBookFile(
  shelf: ShelfRecord,
  existingBookFile: BookFileRecord | null,
  existingBooksById: Map<string, BookRecord>,
) {
  if (shelf.bookType === 'Manga' && existingBookFile?.pageCount === 0) {
    return true;
  }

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
