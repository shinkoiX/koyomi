import {randomUUID} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {Readable} from 'node:stream';
import {pipeline} from 'node:stream/promises';

import type {Logger} from 'pino';

import {dataDirectoryPath} from '../dataPaths.js';
import type {ChunkedUploadSessionPayload} from '../types.js';
import {resolveAllowedStoredLibraryPath} from './libraryPathPolicy.js';
import {
  assertUploadStorageCapacity,
  createUploadByteLimitStream,
  getMaxChunkedUploadSessions,
  getMaxPendingUploadBytes,
  getMaxUploadSizeBytes,
  getUploadSessionTtlMs,
  UploadCapacityError,
  UploadTooLargeError,
} from './uploadLimits.js';
import {saveUploadedShelfFile, type SavedUploadedShelfFile} from './uploadService.js';

export const shelfUploadChunkSizeBytes = 8 * 1024 * 1024;

const chunkedUploadRootPath = path.join(dataDirectoryPath, 'upload-chunks');
const chunkedUploadMetadataFileName = 'metadata.json';
const chunkedUploadIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface ChunkedUploadMetadata {
  chunkCount: number;
  chunkSizeBytes: number;
  createdAt: string;
  expiresAt: string;
  requestedRelativePath: string;
  shelfId: string;
  totalSize: number;
  uploadId: string;
}

let sessionCreationQueue = Promise.resolve();
let cleanupTimer: NodeJS.Timeout | null = null;

export async function createChunkedShelfUpload(input: {
  now?: Date;
  requestedRelativePath: string;
  shelfId: string;
  totalSize: number;
  uploadsPath: string;
}): Promise<ChunkedUploadSessionPayload> {
  const createSession = sessionCreationQueue.then(() => createChunkedShelfUploadSession(input));
  sessionCreationQueue = createSession.then(() => undefined, () => undefined);
  return await createSession;
}

async function createChunkedShelfUploadSession(input: {
  now?: Date;
  requestedRelativePath: string;
  shelfId: string;
  totalSize: number;
  uploadsPath: string;
}): Promise<ChunkedUploadSessionPayload> {
  const maxUploadSizeBytes = getMaxUploadSizeBytes();

  if (input.totalSize > maxUploadSizeBytes) {
    throw new UploadTooLargeError(maxUploadSizeBytes);
  }

  await fs.promises.mkdir(chunkedUploadRootPath, {recursive: true});
  await cleanupExpiredChunkedShelfUploads(input.now?.getTime());
  const uploadsPath = resolveAllowedStoredLibraryPath(input.uploadsPath);

  const activeSessions = await listChunkedUploadMetadata();
  const pendingBytes = activeSessions.reduce((total, metadata) => total + metadata.totalSize, 0);

  if (
    activeSessions.length >= getMaxChunkedUploadSessions()
    || pendingBytes + input.totalSize > getMaxPendingUploadBytes()
  ) {
    throw new UploadCapacityError();
  }

  await Promise.all([
    assertUploadStorageCapacity(chunkedUploadRootPath, input.totalSize * 2),
    assertUploadStorageCapacity(uploadsPath, input.totalSize),
  ]);

  const now = input.now ?? new Date();
  const uploadId = randomUUID();
  const chunkCount = Math.ceil(input.totalSize / shelfUploadChunkSizeBytes);
  const sessionDirectoryPath = getChunkedUploadSessionPath(uploadId);
  const metadata: ChunkedUploadMetadata = {
    chunkCount,
    chunkSizeBytes: shelfUploadChunkSizeBytes,
    createdAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + getUploadSessionTtlMs()).toISOString(),
    requestedRelativePath: input.requestedRelativePath,
    shelfId: input.shelfId,
    totalSize: input.totalSize,
    uploadId,
  };

  await fs.promises.mkdir(sessionDirectoryPath, {recursive: true});
  await fs.promises.writeFile(
    getMetadataFilePath(sessionDirectoryPath),
    `${JSON.stringify(metadata)}\n`,
    'utf8',
  );

  return {
    chunkCount,
    chunkSizeBytes: shelfUploadChunkSizeBytes,
    uploadId,
  };
}

export async function cleanupExpiredChunkedShelfUploads(now = Date.now()) {
  let entries: fs.Dirent[];

  try {
    entries = await fs.promises.readdir(chunkedUploadRootPath, {withFileTypes: true});
  } catch (error) {
    if (isMissingFileError(error)) {
      return 0;
    }

    throw error;
  }

  let removedCount = 0;

  await Promise.all(entries.filter((entry) => entry.isDirectory()).map(async (entry) => {
    const sessionDirectoryPath = path.join(chunkedUploadRootPath, entry.name);
    const metadata = await readMetadataFile(sessionDirectoryPath);

    if (!metadata || Date.parse(metadata.expiresAt) <= now) {
      await fs.promises.rm(sessionDirectoryPath, {force: true, recursive: true});
      removedCount += 1;
    }
  }));

  return removedCount;
}

export function startChunkedUploadCleanupScheduler(logger: Logger) {
  if (cleanupTimer) {
    return;
  }

  const cleanup = () => {
    void cleanupExpiredChunkedShelfUploads().catch((error: unknown) => {
      logger.error({err: error}, 'Failed to clean up expired chunked upload sessions');
    });
  };

  cleanup();
  cleanupTimer = setInterval(cleanup, Math.min(getUploadSessionTtlMs(), 15 * 60 * 1000));
  cleanupTimer.unref();
}

export async function saveChunkedShelfUploadChunk(input: {
  chunkIndex: number;
  inputStream: NodeJS.ReadableStream;
  shelfId: string;
  uploadId: string;
}): Promise<void> {
  const metadata = await readChunkedUploadMetadata(input.uploadId, input.shelfId);
  const expectedChunkSize = getExpectedChunkSize(metadata, input.chunkIndex);
  const sessionDirectoryPath = getChunkedUploadSessionPath(input.uploadId);
  const chunkFilePath = getChunkFilePath(sessionDirectoryPath, input.chunkIndex);
  const tempChunkFilePath = path.join(sessionDirectoryPath, `.chunk-${input.chunkIndex}-${randomUUID()}.tmp`);

  try {
    await pipeline(
      input.inputStream,
      createUploadByteLimitStream(expectedChunkSize),
      fs.createWriteStream(tempChunkFilePath),
    );
    const chunkStat = await fs.promises.stat(tempChunkFilePath);

    if (chunkStat.size !== expectedChunkSize) {
      throw new UploadChunkError('Upload chunk size is invalid.');
    }

    await fs.promises.rm(chunkFilePath, {force: true});
    await fs.promises.rename(tempChunkFilePath, chunkFilePath);
  } catch (error) {
    await fs.promises.rm(tempChunkFilePath, {force: true});
    throw error;
  }
}

export async function completeChunkedShelfUpload(input: {
  logger: Logger;
  shelfId: string;
  uploadId: string;
  uploadsPath: string;
}): Promise<SavedUploadedShelfFile> {
  const metadata = await readChunkedUploadMetadata(input.uploadId, input.shelfId);
  const sessionDirectoryPath = getChunkedUploadSessionPath(input.uploadId);

  await assertChunkedUploadComplete(metadata);

  const uploadedFile = await saveUploadedShelfFile({
    expectedSizeBytes: metadata.totalSize,
    inputStream: Readable.from(readChunkFiles(metadata)),
    logger: input.logger,
    requestedRelativePath: metadata.requestedRelativePath,
    uploadsPath: input.uploadsPath,
  });

  try {
    await fs.promises.rm(sessionDirectoryPath, {force: true, recursive: true});
  } catch (error) {
    input.logger.warn({err: error, uploadId: input.uploadId}, 'Failed to remove completed chunked upload session');
  }

  return uploadedFile;
}

export async function abortChunkedShelfUpload(input: {
  shelfId: string;
  uploadId: string;
}): Promise<void> {
  assertChunkedUploadId(input.uploadId);
  try {
    await readChunkedUploadMetadata(input.uploadId, input.shelfId);
  } catch (error) {
    if (error instanceof ChunkedUploadNotFoundError) {
      return;
    }

    throw error;
  }

  await fs.promises.rm(getChunkedUploadSessionPath(input.uploadId), {force: true, recursive: true});
}

async function assertChunkedUploadComplete(metadata: ChunkedUploadMetadata) {
  const sessionDirectoryPath = getChunkedUploadSessionPath(metadata.uploadId);

  for (let chunkIndex = 0; chunkIndex < metadata.chunkCount; chunkIndex += 1) {
    const chunkFilePath = getChunkFilePath(sessionDirectoryPath, chunkIndex);
    let chunkStat: fs.Stats;

    try {
      chunkStat = await fs.promises.stat(chunkFilePath);
    } catch (error) {
      if (isMissingFileError(error)) {
        throw new UploadChunkError('Chunked upload is incomplete.');
      }

      throw error;
    }

    if (!chunkStat.isFile() || chunkStat.size !== getExpectedChunkSize(metadata, chunkIndex)) {
      throw new UploadChunkError('Chunked upload is incomplete.');
    }
  }
}

async function* readChunkFiles(metadata: ChunkedUploadMetadata) {
  const sessionDirectoryPath = getChunkedUploadSessionPath(metadata.uploadId);

  for (let chunkIndex = 0; chunkIndex < metadata.chunkCount; chunkIndex += 1) {
    const chunkStream = fs.createReadStream(getChunkFilePath(sessionDirectoryPath, chunkIndex));

    for await (const chunk of chunkStream) {
      yield chunk;
    }
  }
}

async function readChunkedUploadMetadata(uploadId: string, shelfId: string) {
  assertChunkedUploadId(uploadId);

  const sessionDirectoryPath = getChunkedUploadSessionPath(uploadId);
  const metadata = await readMetadataFile(sessionDirectoryPath);

  if (!metadata || metadata.shelfId !== shelfId || Date.parse(metadata.expiresAt) <= Date.now()) {
    await fs.promises.rm(sessionDirectoryPath, {force: true, recursive: true});
    throw new ChunkedUploadNotFoundError();
  }

  return metadata;
}

async function listChunkedUploadMetadata() {
  const entries = await fs.promises.readdir(chunkedUploadRootPath, {withFileTypes: true});
  const metadata = await Promise.all(entries.filter((entry) => entry.isDirectory()).map((entry) => (
    readMetadataFile(path.join(chunkedUploadRootPath, entry.name))
  )));

  return metadata.filter((record): record is ChunkedUploadMetadata => record !== null);
}

async function readMetadataFile(sessionDirectoryPath: string) {
  let rawMetadata: string;

  try {
    rawMetadata = await fs.promises.readFile(getMetadataFilePath(sessionDirectoryPath), 'utf8');
  } catch (error) {
    if (isMissingFileError(error)) {
      return null;
    }

    throw error;
  }

  try {
    const metadata = JSON.parse(rawMetadata) as unknown;
    return isChunkedUploadMetadata(metadata) ? metadata : null;
  } catch {
    return null;
  }
}

function getExpectedChunkSize(metadata: ChunkedUploadMetadata, chunkIndex: number) {
  if (!Number.isSafeInteger(chunkIndex) || chunkIndex < 0 || chunkIndex >= metadata.chunkCount) {
    throw new UploadChunkError('Upload chunk index is invalid.');
  }

  if (chunkIndex === metadata.chunkCount - 1) {
    return metadata.totalSize - (metadata.chunkCount - 1) * metadata.chunkSizeBytes;
  }

  return metadata.chunkSizeBytes;
}

function getChunkedUploadSessionPath(uploadId: string) {
  return path.join(chunkedUploadRootPath, uploadId);
}

function getMetadataFilePath(sessionDirectoryPath: string) {
  return path.join(sessionDirectoryPath, chunkedUploadMetadataFileName);
}

function getChunkFilePath(sessionDirectoryPath: string, chunkIndex: number) {
  return path.join(sessionDirectoryPath, `chunk-${String(chunkIndex).padStart(8, '0')}`);
}

function assertChunkedUploadId(uploadId: string) {
  if (!chunkedUploadIdPattern.test(uploadId)) {
    throw new UploadChunkError('Chunked upload id is invalid.');
  }
}

function isChunkedUploadMetadata(value: unknown): value is ChunkedUploadMetadata {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const metadata = value as Record<string, unknown>;

  return (
    typeof metadata.uploadId === 'string' &&
    chunkedUploadIdPattern.test(metadata.uploadId) &&
    typeof metadata.shelfId === 'string' &&
    metadata.shelfId.length > 0 &&
    typeof metadata.requestedRelativePath === 'string' &&
    metadata.requestedRelativePath.length > 0 &&
    typeof metadata.totalSize === 'number' &&
    Number.isSafeInteger(metadata.totalSize) &&
    metadata.totalSize > 0 &&
    typeof metadata.chunkSizeBytes === 'number' &&
    metadata.chunkSizeBytes === shelfUploadChunkSizeBytes &&
    typeof metadata.chunkCount === 'number' &&
    Number.isSafeInteger(metadata.chunkCount) &&
    metadata.chunkCount === Math.ceil(metadata.totalSize / metadata.chunkSizeBytes) &&
    typeof metadata.createdAt === 'string' &&
    Number.isFinite(Date.parse(metadata.createdAt)) &&
    typeof metadata.expiresAt === 'string' &&
    Number.isFinite(Date.parse(metadata.expiresAt))
  );
}

function isMissingFileError(error: unknown) {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 'ENOENT';
}

export class ChunkedUploadNotFoundError extends Error {
  constructor() {
    super('Chunked upload session not found.');
    this.name = 'ChunkedUploadNotFoundError';
  }
}

export class UploadChunkError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UploadChunkError';
  }
}
