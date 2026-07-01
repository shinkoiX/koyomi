import {randomUUID} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {Readable} from 'node:stream';
import {pipeline} from 'node:stream/promises';

import type {Logger} from 'pino';

import {dataDirectoryPath} from '../dataPaths.js';
import type {ChunkedUploadSessionPayload} from '../types.js';
import {saveUploadedShelfFile, type SavedUploadedShelfFile} from './uploadService.js';

export const shelfUploadChunkSizeBytes = 8 * 1024 * 1024;

const chunkedUploadRootPath = path.join(dataDirectoryPath, 'upload-chunks');
const chunkedUploadMetadataFileName = 'metadata.json';
const chunkedUploadIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface ChunkedUploadMetadata {
  chunkCount: number;
  chunkSizeBytes: number;
  createdAt: string;
  requestedRelativePath: string;
  shelfId: string;
  totalSize: number;
  uploadId: string;
}

export async function createChunkedShelfUpload(input: {
  requestedRelativePath: string;
  shelfId: string;
  totalSize: number;
}): Promise<ChunkedUploadSessionPayload> {
  const uploadId = randomUUID();
  const chunkCount = Math.ceil(input.totalSize / shelfUploadChunkSizeBytes);
  const sessionDirectoryPath = getChunkedUploadSessionPath(uploadId);
  const metadata: ChunkedUploadMetadata = {
    chunkCount,
    chunkSizeBytes: shelfUploadChunkSizeBytes,
    createdAt: new Date().toISOString(),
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
    await pipeline(input.inputStream, fs.createWriteStream(tempChunkFilePath));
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
  let rawMetadata: string;

  try {
    rawMetadata = await fs.promises.readFile(getMetadataFilePath(sessionDirectoryPath), 'utf8');
  } catch (error) {
    if (isMissingFileError(error)) {
      throw new ChunkedUploadNotFoundError();
    }

    throw error;
  }

  const metadata = JSON.parse(rawMetadata) as unknown;

  if (!isChunkedUploadMetadata(metadata) || metadata.shelfId !== shelfId) {
    throw new ChunkedUploadNotFoundError();
  }

  return metadata;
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
    typeof metadata.createdAt === 'string'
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
