import {createHash, randomUUID} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {pipeline} from 'node:stream/promises';

import type {Logger} from 'pino';

import {companionBinding, companionSizeLimit} from '../../shared/library/companionUpload.js';
import {isPathWithinDirectory, toClientPath} from '../pathUtils.js';
import type {UploadedShelfFile, UploadPreviewCandidate, UploadPreviewPayload} from '../types.js';
import {resolveAllowedStoredLibraryPath} from './libraryPathPolicy.js';
import {
  assertUploadStorageCapacity,
  createUploadByteLimitStream,
  getMaxUploadSizeBytes,
  UploadTooLargeError,
} from './uploadLimits.js';

export function parseUploadRelativePath(
  uploadPathValue: string | undefined,
  uploadFileNameValue: string | undefined,
): {success: true; relativePath: string} | {success: false; error: string} {
  const rawValue = uploadPathValue ?? uploadFileNameValue;

  if (!rawValue) {
    return {success: false, error: 'Upload filename is required.'};
  }

  let decodedValue = '';

  try {
    decodedValue = decodeURIComponent(rawValue).trim();
  } catch {
    return {success: false, error: 'Upload path is invalid.'};
  }

  if (!decodedValue || decodedValue.includes('\0')) {
    return {success: false, error: 'Upload path is invalid.'};
  }

  const normalizedPath = decodedValue.replace(/\\/g, '/').replace(/\/+/g, '/');

  if (
    normalizedPath.startsWith('/') ||
    normalizedPath.startsWith('./') ||
    normalizedPath.startsWith('../') ||
    /^[A-Za-z]:\//.test(normalizedPath)
  ) {
    return {success: false, error: 'Upload path is invalid.'};
  }

  const segments = normalizedPath.split('/');

  if (segments.some((segment) => !segment || segment === '.' || segment === '..')) {
    return {success: false, error: 'Upload path is invalid.'};
  }

  return {success: true, relativePath: segments.join('/')};
}

export async function saveUploadedShelfFile(input: {
  uploadsPath: string;
  requestedRelativePath: string;
  inputStream: NodeJS.ReadableStream;
  logger: Logger;
  expectedSizeBytes?: number;
  maxSizeBytes?: number;
}): Promise<SavedUploadedShelfFile> {
  const targetDirectoryPath = resolveAllowedStoredLibraryPath(input.uploadsPath);
  const requestedTarget = getRequestedUploadPath(targetDirectoryPath, input.requestedRelativePath);
  const targetFilePath = requestedTarget.absolutePath;
  const tempFilePath = path.join(
    path.dirname(targetFilePath),
    `.upload-${process.pid}-${Date.now()}-${randomUUID()}.tmp`,
  );

  fs.mkdirSync(path.dirname(tempFilePath), {recursive: true});

  try {
    const limit = input.maxSizeBytes ?? getMaxUploadSizeBytes();
    const companion = companionBinding(input.requestedRelativePath);
    const maxSizeBytes = companion ? Math.min(limit, companionSizeLimit) : limit;

    if (input.expectedSizeBytes !== undefined) {
      if (input.expectedSizeBytes > maxSizeBytes) {
        throw new UploadTooLargeError(maxSizeBytes);
      }

      await assertUploadStorageCapacity(targetDirectoryPath, input.expectedSizeBytes);
    }

    await pipeline(
      input.inputStream,
      createUploadByteLimitStream(maxSizeBytes),
      fs.createWriteStream(tempFilePath),
    );
    const fileStat = await fs.promises.stat(tempFilePath);

    if (fileStat.size === 0) {
      await fs.promises.rm(tempFilePath, {force: true});
      input.logger.warn('Removed empty uploaded file');
      throw new EmptyUploadBodyError();
    }

    if (fs.existsSync(targetFilePath)) {
      const existingFileStat = await fs.promises.stat(targetFilePath);

      if (
        existingFileStat.isFile() &&
        existingFileStat.size === fileStat.size &&
        await haveSameFileHash(targetFilePath, tempFilePath)
      ) {
        await fs.promises.rm(tempFilePath, {force: true});

        return {
          absolutePath: targetFilePath,
          fileName: path.basename(targetFilePath),
          size: existingFileStat.size,
          status: 'skipped',
          storedPath: toClientPath(targetFilePath),
          wasRenamed: false,
        };
      }
    }

    const uploadTarget = getAvailableUploadPath(targetDirectoryPath, input.requestedRelativePath);
    if (companion && uploadTarget.candidateIndex > 0) throw new UploadPathError('A different metadata companion already exists.');
    await fs.promises.rename(tempFilePath, uploadTarget.absolutePath);

    return {
      absolutePath: uploadTarget.absolutePath,
      fileName: path.basename(uploadTarget.absolutePath),
      size: fileStat.size,
      status: 'uploaded',
      storedPath: toClientPath(uploadTarget.absolutePath),
      wasRenamed: uploadTarget.candidateIndex > 0,
    };
  } catch (error) {
    await fs.promises.rm(tempFilePath, {force: true});
    throw error;
  }
}

export async function previewShelfUploads(input: {
  uploadsPath: string;
  candidates: UploadPreviewCandidate[];
}): Promise<UploadPreviewPayload> {
  const targetDirectoryPath = resolveAllowedStoredLibraryPath(input.uploadsPath);
  const items = await Promise.all(input.candidates.map(async (candidate) => {
    const requestedTarget = getRequestedUploadPath(targetDirectoryPath, candidate.relativePath);

    if (!fs.existsSync(requestedTarget.absolutePath)) {
      return {
        relativePath: candidate.relativePath,
        size: candidate.size,
        status: 'upload' as const,
        storedPath: toClientPath(requestedTarget.absolutePath),
      };
    }

    const existingFileStat = await fs.promises.stat(requestedTarget.absolutePath);

    if (
      existingFileStat.isFile() &&
      existingFileStat.size === candidate.size &&
      await hasFileHash(requestedTarget.absolutePath, candidate.contentHash)
    ) {
      return {
        relativePath: candidate.relativePath,
        size: existingFileStat.size,
        status: 'skip' as const,
        storedPath: toClientPath(requestedTarget.absolutePath),
      };
    }

    return {
      relativePath: candidate.relativePath,
      size: candidate.size,
      status: 'upload' as const,
      storedPath: toClientPath(requestedTarget.absolutePath),
    };
  }));

  return {items};
}

function getRequestedUploadPath(directoryPath: string, relativePath: string) {
  const parsedRelativePath = path.posix.parse(relativePath);
  const targetSubdirectoryPath = path.resolve(directoryPath, parsedRelativePath.dir || '.');

  if (!isPathWithinDirectory(directoryPath, targetSubdirectoryPath)) {
    throw new UploadPathError();
  }

  const parsedFile = path.parse(parsedRelativePath.base);
  const normalizedBaseName = parsedFile.name || 'upload';
  const normalizedExtension = parsedFile.ext;

  return {
    absolutePath: path.join(targetSubdirectoryPath, `${normalizedBaseName}${normalizedExtension}`),
  };
}

function getAvailableUploadPath(directoryPath: string, relativePath: string) {
  const parsedRelativePath = path.posix.parse(relativePath);
  const targetSubdirectoryPath = path.resolve(directoryPath, parsedRelativePath.dir || '.');

  if (!isPathWithinDirectory(directoryPath, targetSubdirectoryPath)) {
    throw new UploadPathError();
  }

  const parsedFile = path.parse(parsedRelativePath.base);
  const normalizedBaseName = parsedFile.name || 'upload';
  const normalizedExtension = parsedFile.ext;
  let candidateIndex = 0;

  while (true) {
    const candidateFileName =
      candidateIndex === 0
        ? `${normalizedBaseName}${normalizedExtension}`
        : `${normalizedBaseName} (${candidateIndex})${normalizedExtension}`;
    const candidatePath = path.join(targetSubdirectoryPath, candidateFileName);

    if (!fs.existsSync(candidatePath)) {
      return {absolutePath: candidatePath, candidateIndex};
    }

    candidateIndex += 1;
  }
}

async function haveSameFileHash(leftFilePath: string, rightFilePath: string) {
  const [leftHash, rightHash] = await Promise.all([
    hashFile(leftFilePath),
    hashFile(rightFilePath),
  ]);

  return leftHash === rightHash;
}

async function hasFileHash(filePath: string, expectedHash: string) {
  return await hashFile(filePath) === expectedHash;
}

export function hashFile(filePath: string) {
  return new Promise<string>((resolve, reject) => {
    const hash = createHash('sha256');
    const stream = fs.createReadStream(filePath);

    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('end', () => resolve(hash.digest('hex')));
    stream.on('error', reject);
  });
}

export class UploadPathError extends Error {
  constructor(message = 'Upload path is invalid.') {
    super(message);
    this.name = 'UploadPathError';
  }
}

export class EmptyUploadBodyError extends Error {
  constructor() {
    super('Upload body is empty.');
    this.name = 'EmptyUploadBodyError';
  }
}

export interface SavedUploadedShelfFile extends UploadedShelfFile {
  absolutePath: string;
  wasRenamed: boolean;
}
