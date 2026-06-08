import {createHash} from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import type {Logger} from 'pino';

import type {EpubBookMetadata} from '../epub/epubMetadataScanner.js';
import {scanEpubMetadata} from '../epub/epubMetadataScanner.js';
import type {BookFileRecord, BookFileSourceType} from '../types.js';

export interface FileScanCandidate {
  absolutePath: string;
  existingBookFile: BookFileRecord | null;
  shouldRescanMetadata: boolean;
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
      contentFingerprint: string;
      errorMessages: string[];
      existingBookFile: BookFileRecord | null;
      fileMtime: number;
      fileName: string;
      fileSize: number;
      metadata: EpubBookMetadata;
      scannedAt: string;
      sourceType: BookFileSourceType;
      storedPath: string;
    }
  | {kind: 'unchanged'; errorMessages: string[]; storedPath: string};

export function collectSupportedFiles(directoryPath: string, seenFilePaths: Set<string>) {
  const files: string[] = [];
  let skippedFileCount = 0;
  const entries = fs.readdirSync(directoryPath, {withFileTypes: true});

  for (const entry of entries) {
    const absolutePath = path.join(directoryPath, entry.name);

    if (entry.isDirectory()) {
      const nestedFiles = collectSupportedFiles(absolutePath, seenFilePaths);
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

    if (path.extname(entry.name).toLowerCase() !== '.epub') {
      skippedFileCount += 1;
      continue;
    }

    files.push(resolvedPath);
  }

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
    const fileMtime = Math.trunc(fileStat.mtimeMs);
    const fileName = path.basename(candidate.absolutePath);
    const fileSize = fileStat.size;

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

    const contentFingerprint = await hashFile(candidate.absolutePath);
    const fallbackMetadata = buildFallbackBookMetadata(path.parse(candidate.absolutePath).name);
    const metadataResult = await scanBookMetadata({
      absolutePath: candidate.absolutePath,
      contentFingerprint,
      fallbackMetadata,
      logger,
      storedPath: candidate.storedPath,
    });

    return {
      kind: 'scanned',
      contentFingerprint,
      errorMessages: metadataResult.errorMessages,
      existingBookFile: candidate.existingBookFile,
      fileMtime,
      fileName,
      fileSize,
      metadata: metadataResult.metadata,
      scannedAt,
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
  contentFingerprint: string;
  fallbackMetadata: ReturnType<typeof buildFallbackBookMetadata>;
  logger: Logger;
}) {
  try {
    return {
      errorMessages: [],
      metadata: await scanEpubMetadata({
        contentFingerprint: input.contentFingerprint,
        fallbackTitle: input.fallbackMetadata.title,
        filePath: input.absolutePath,
        logger: input.logger.child({
          absolutePath: input.absolutePath,
          contentFingerprint: input.contentFingerprint,
          storedPath: input.storedPath,
        }),
      }),
    };
  } catch (error) {
    input.logger.warn(
      {
        absolutePath: input.absolutePath,
        err: error,
        fallbackTitle: input.fallbackMetadata.title,
        storedPath: input.storedPath,
      },
      'Failed to read EPUB metadata; using fallback metadata',
    );

    return {
      errorMessages: [`Failed to read metadata for ${input.storedPath}: ${getErrorMessage(error)}`],
      metadata: input.fallbackMetadata,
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
