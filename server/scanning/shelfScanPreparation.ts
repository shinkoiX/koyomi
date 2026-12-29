import {createHash} from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import type {Logger} from 'pino';

import {scanMangaArchiveMetadata} from '../manga/mangaArchiveScanner.js';
import {isMangaImagePath} from '../manga/mangaSourceTypes.js';
import {inspectDirectoryMangaVolume} from '../manga/sources/directoryMangaSource.js';
import {scanNovelMetadata} from '../novels/novelFormatRegistry.js';
import {compareNaturalText} from '../sortUtils.js';
import type {BookFileRecord, BookFileSourceType, ShelfBookType} from '../types.js';
import type {ScannedBookMetadata} from './scannedBookMetadata.js';

export interface FileScanCandidate {
  absolutePath: string;
  bookFingerprint?: string;
  bookTitle?: string;
  bookType: ShelfBookType;
  existingBookFile: BookFileRecord | null;
  shouldExtractMangaCover: boolean;
  shouldRescanMetadata: boolean;
  shouldUpdateBookMetadata: boolean;
  sourceType: BookFileSourceType;
  storedPath: string;
}

export type PreparedFileScanResult =
  | {
      kind: 'error';
      absolutePath: string;
      error: unknown;
      errorMessages: string[];
      sourceType: BookFileSourceType;
      storedPath: string;
    }
  | {
      kind: 'refresh';
      errorMessages: string[];
      existingBookFile: BookFileRecord;
      fileMtime: number;
      fileName: string;
      fileSize: number;
      scannedAt: string;
      sourceType: BookFileSourceType;
      storedPath: string;
    }
  | {
      kind: 'scanned';
      bookFingerprint: string;
      errorMessages: string[];
      existingBookFile: BookFileRecord | null;
      fileFingerprint: string;
      fileMtime: number;
      fileName: string;
      fileSize: number;
      metadata: ScannedBookMetadata;
      pageCount: number;
      scannedAt: string;
      shouldUpdateBookMetadata: boolean;
      sourceType: BookFileSourceType;
      storedPath: string;
    }
  | {kind: 'unchanged'; errorMessages: string[]; storedPath: string};

export function collectSupportedFiles(
  directoryPath: string,
  seenFilePaths: Set<string>,
  supportedExtensions: readonly string[],
  options: {includeMangaDirectories?: boolean} = {},
) {
  return collectSupportedEntries(directoryPath, seenFilePaths, supportedExtensions, {
    depth: 0,
    includeMangaDirectories: options.includeMangaDirectories ?? false,
  });
}

function collectSupportedEntries(
  directoryPath: string,
  seenFilePaths: Set<string>,
  supportedExtensions: readonly string[],
  options: {depth: number; includeMangaDirectories: boolean},
) {
  const files: string[] = [];
  let skippedFileCount = 0;
  let directImageFileCount = 0;
  let directSkippedNonImageCount = 0;
  const entries = fs.readdirSync(directoryPath, {withFileTypes: true})
    .sort((left, right) => compareNaturalText(left.name, right.name));

  for (const entry of entries) {
    const absolutePath = path.join(directoryPath, entry.name);

    if (entry.isDirectory()) {
      const nestedFiles = collectSupportedEntries(absolutePath, seenFilePaths, supportedExtensions, {
        depth: options.depth + 1,
        includeMangaDirectories: options.includeMangaDirectories,
      });
      files.push(...nestedFiles.files);
      skippedFileCount += nestedFiles.skippedFileCount;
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

    if (!supportedExtensions.includes(path.extname(entry.name).toLowerCase())) {
      if (options.includeMangaDirectories && isMangaImagePath(entry.name)) {
        directImageFileCount += 1;
      } else {
        directSkippedNonImageCount += 1;
      }
      continue;
    }

    files.push(resolvedPath);
  }

  if (
    options.includeMangaDirectories
    && options.depth > 0
    && files.length === 0
    && directImageFileCount > 0
  ) {
    const resolvedDirectoryPath = path.resolve(directoryPath);

    if (!seenFilePaths.has(resolvedDirectoryPath)) {
      seenFilePaths.add(resolvedDirectoryPath);
      files.push(resolvedDirectoryPath);
    }

    return {files, skippedFileCount};
  }

  skippedFileCount += directImageFileCount + directSkippedNonImageCount;
  return {files, skippedFileCount};
}

export async function prepareFileScans(input: {
  candidates: FileScanCandidate[];
  concurrency: number;
  logger: Logger;
}) {
  return mapWithConcurrency(input.candidates, input.concurrency, async (candidate) => {
    return prepareFileScan(candidate, input.logger);
  });
}

export function resolveScanConcurrency(value: string | undefined) {
  const parsedValue = Number.parseInt(value ?? '', 10);

  if (Number.isFinite(parsedValue) && parsedValue > 0) {
    return parsedValue;
  }

  return Math.max(1, Math.min(4, getAvailableParallelism()));
}

async function prepareFileScan(
  candidate: FileScanCandidate,
  logger: Logger,
): Promise<PreparedFileScanResult> {
  try {
    const fileStat = await fs.promises.stat(candidate.absolutePath);
    const scannedAt = new Date().toISOString();
    const isDirectory = fileStat.isDirectory();
    const directoryStats = isDirectory
      ? await inspectDirectoryMangaVolume(candidate.absolutePath)
      : null;
    let fileMtime = directoryStats ? directoryStats.fileMtime : Math.trunc(fileStat.mtimeMs);
    const fileName = path.basename(candidate.absolutePath);
    const fileSize = directoryStats ? directoryStats.fileSize : fileStat.size;
    const previous = candidate.existingBookFile;
    let fingerprint = directoryStats?.fileFingerprint;
    if (previous && previous.fileSize === fileSize && previous.fileMtime !== fileMtime) {
      // The original timestamp participates in the reader revision. A copy or directory touch can change mtime without changing content.
      fingerprint ??= await hashFile(candidate.absolutePath);
      if (previous.contentFingerprint === fingerprint) fileMtime = previous.fileMtime;
    }

    if (!candidate.shouldRescanMetadata && canSkipUnchangedBookFile(candidate.existingBookFile, {
      fileMtime,
      fileSize,
      sourceType: candidate.sourceType,
    })) {
      return {kind: 'unchanged', errorMessages: [], storedPath: candidate.storedPath};
    }

    if (
      !candidate.shouldRescanMetadata &&
      candidate.existingBookFile &&
      canRefreshBookFileWithoutRescan(candidate.existingBookFile, {fileMtime, fileSize})
    ) {
      return {
        kind: 'refresh',
        errorMessages: [],
        existingBookFile: candidate.existingBookFile,
        fileMtime,
        fileName,
        fileSize,
        scannedAt,
        sourceType: candidate.sourceType,
        storedPath: candidate.storedPath,
      };
    }

    const fileFingerprint = fingerprint ?? await hashFile(candidate.absolutePath);
    const bookFingerprint = candidate.bookFingerprint ?? fileFingerprint;
    const fallbackMetadata = buildFallbackBookMetadata(
      candidate.bookTitle ?? path.parse(candidate.absolutePath).name,
    );
    const metadataResult = await scanBookMetadata({
      absolutePath: candidate.absolutePath,
      bookType: candidate.bookType,
      fileFingerprint,
      fallbackMetadata,
      logger,
      shouldExtractMangaCover: candidate.shouldExtractMangaCover,
      storedPath: candidate.storedPath,
    });

    return {
      kind: 'scanned',
      bookFingerprint,
      errorMessages: metadataResult.errorMessages,
      existingBookFile: candidate.existingBookFile,
      fileFingerprint,
      fileMtime,
      fileName,
      fileSize,
      metadata: metadataResult.metadata,
      pageCount: metadataResult.pageCount,
      scannedAt,
      shouldUpdateBookMetadata: candidate.shouldUpdateBookMetadata,
      sourceType: candidate.sourceType,
      storedPath: candidate.storedPath,
    };
  } catch (error) {
    return {
      kind: 'error',
      absolutePath: candidate.absolutePath,
      error,
      errorMessages: [`Failed to scan ${candidate.storedPath}: ${getErrorMessage(error)}`],
      sourceType: candidate.sourceType,
      storedPath: candidate.storedPath,
    };
  }
}

async function scanBookMetadata(input: {
  absolutePath: string;
  storedPath: string;
  bookType: ShelfBookType;
  fileFingerprint: string;
  fallbackMetadata: ReturnType<typeof buildFallbackBookMetadata>;
  logger: Logger;
  shouldExtractMangaCover: boolean;
}) {
  try {
    if (input.bookType === 'Manga') {
      const scanResult = await scanMangaArchiveMetadata({
        bookTitle: input.fallbackMetadata.title,
        fileFingerprint: input.fileFingerprint,
        filePath: input.absolutePath,
        shouldExtractCover: input.shouldExtractMangaCover,
      });

      return {
        errorMessages: [],
        ...scanResult,
      };
    }

    return {
      errorMessages: [],
      metadata: await scanNovelMetadata({
        contentFingerprint: input.fileFingerprint,
        fallbackTitle: input.fallbackMetadata.title,
        filePath: input.absolutePath,
        logger: input.logger.child({
          absolutePath: input.absolutePath,
          contentFingerprint: input.fileFingerprint,
          storedPath: input.storedPath,
        }),
      }),
      pageCount: 0,
    };
  } catch (error) {
    input.logger.warn(
      {
        absolutePath: input.absolutePath,
        err: error,
        fallbackTitle: input.fallbackMetadata.title,
        storedPath: input.storedPath,
      },
      'Failed to read book metadata; using fallback metadata',
    );

    return {
      errorMessages: [`Failed to read metadata for ${input.storedPath}: ${getErrorMessage(error)}`],
      metadata: input.fallbackMetadata,
      pageCount: 0,
    };
  }
}

function buildFallbackBookMetadata(fileStem: string) {
  return {
    author: '',
    cover: '',
    coverThumbnail: '',
    description: '',
    publisher: '',
    language: '',
    publishedAt: '',
    isbn: '',
    serialStartedAt: '',
    serialUpdatedAt: '',
    serialUrl: '',
    subjects: [],
    title: fileStem,
  };
}

function canSkipUnchangedBookFile(
  bookFile: BookFileRecord | null,
  nextScan: {fileMtime: number; fileSize: number; sourceType: BookFileSourceType},
) {
  return (
    bookFile !== null &&
    !bookFile.isMissing &&
    bookFile.sourceType === nextScan.sourceType &&
    hasUnchangedFileStats(bookFile, nextScan)
  );
}

function canRefreshBookFileWithoutRescan(
  bookFile: BookFileRecord | null,
  nextScan: {fileMtime: number; fileSize: number},
) {
  return bookFile !== null && hasUnchangedFileStats(bookFile, nextScan);
}

function hasUnchangedFileStats(
  bookFile: BookFileRecord,
  nextScan: {fileMtime: number; fileSize: number},
) {
  return bookFile.fileMtime === nextScan.fileMtime && bookFile.fileSize === nextScan.fileSize;
}

async function mapWithConcurrency<TInput, TOutput>(
  items: TInput[],
  concurrency: number,
  worker: (item: TInput, index: number) => Promise<TOutput>,
) {
  if (items.length === 0) {
    return [] as TOutput[];
  }

  const results = new Array<TOutput>(items.length);
  let nextIndex = 0;
  const workerCount = Math.max(1, Math.min(concurrency, items.length));

  await Promise.all(
    Array.from({length: workerCount}, async () => {
      while (true) {
        const currentIndex = nextIndex;
        nextIndex += 1;

        if (currentIndex >= items.length) {
          return;
        }

        results[currentIndex] = await worker(items[currentIndex], currentIndex);
      }
    }),
  );

  return results;
}

function getAvailableParallelism() {
  if (typeof os.availableParallelism === 'function') {
    return os.availableParallelism();
  }

  return os.cpus().length;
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
