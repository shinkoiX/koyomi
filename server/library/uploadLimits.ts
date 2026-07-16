import fs from 'node:fs';
import path from 'node:path';
import {Transform, type TransformCallback} from 'node:stream';

const defaultMaxUploadSizeBytes = 2 * 1024 * 1024 * 1024;
const defaultMaxPendingUploadBytes = 8 * 1024 * 1024 * 1024;
const defaultMaxChunkedUploadSessions = 20;
const defaultUploadSessionTtlMs = 24 * 60 * 60 * 1000;
const defaultUploadStorageReserveBytes = 256 * 1024 * 1024;

export function getMaxUploadSizeBytes() {
  return readPositiveIntegerEnvironmentVariable('KOYOMI_MAX_UPLOAD_BYTES', defaultMaxUploadSizeBytes);
}

export function getMaxPendingUploadBytes() {
  return readPositiveIntegerEnvironmentVariable(
    'KOYOMI_MAX_PENDING_UPLOAD_BYTES',
    defaultMaxPendingUploadBytes,
  );
}

export function getMaxChunkedUploadSessions() {
  return readPositiveIntegerEnvironmentVariable(
    'KOYOMI_MAX_CHUNK_UPLOAD_SESSIONS',
    defaultMaxChunkedUploadSessions,
  );
}

export function getUploadSessionTtlMs() {
  return readPositiveIntegerEnvironmentVariable('KOYOMI_UPLOAD_SESSION_TTL_MS', defaultUploadSessionTtlMs);
}

export function getUploadStorageReserveBytes() {
  return readPositiveIntegerEnvironmentVariable(
    'KOYOMI_UPLOAD_STORAGE_RESERVE_BYTES',
    defaultUploadStorageReserveBytes,
  );
}

export function createUploadByteLimitStream(maxSizeBytes = getMaxUploadSizeBytes()) {
  let receivedBytes = 0;

  return new Transform({
    transform(chunk: Buffer, _encoding: BufferEncoding, callback: TransformCallback) {
      receivedBytes += chunk.length;

      if (receivedBytes > maxSizeBytes) {
        callback(new UploadTooLargeError(maxSizeBytes));
        return;
      }

      callback(null, chunk);
    },
  });
}

export async function assertUploadStorageCapacity(targetPath: string, requiredBytes: number) {
  const existingPath = findNearestExistingPath(targetPath);
  const fileSystemStats = await fs.promises.statfs(existingPath, {bigint: true});
  const availableBytes = fileSystemStats.bavail * fileSystemStats.bsize;
  const requiredWithReserve = BigInt(requiredBytes + getUploadStorageReserveBytes());

  if (availableBytes < requiredWithReserve) {
    throw new UploadInsufficientStorageError();
  }
}

function findNearestExistingPath(targetPath: string) {
  let currentPath = path.resolve(targetPath);

  while (!fs.existsSync(currentPath)) {
    const parentPath = path.dirname(currentPath);

    if (parentPath === currentPath) {
      return currentPath;
    }

    currentPath = parentPath;
  }

  return currentPath;
}

function readPositiveIntegerEnvironmentVariable(name: string, fallback: number) {
  const rawValue = process.env[name]?.trim();

  if (!rawValue) {
    return fallback;
  }

  const value = Number(rawValue);

  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new Error(`${name} must be a positive safe integer.`);
  }

  return value;
}

export class UploadTooLargeError extends Error {
  constructor(maxSizeBytes: number) {
    super(`Upload exceeds the maximum size of ${maxSizeBytes} bytes.`);
    this.name = 'UploadTooLargeError';
  }
}

export class UploadInsufficientStorageError extends Error {
  constructor() {
    super('There is not enough storage available for this upload.');
    this.name = 'UploadInsufficientStorageError';
  }
}

export class UploadCapacityError extends Error {
  constructor() {
    super('Too many uploads are currently pending.');
    this.name = 'UploadCapacityError';
  }
}
