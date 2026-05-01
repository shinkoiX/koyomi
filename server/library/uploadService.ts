import fs from 'node:fs';
import path from 'node:path';
import {pipeline} from 'node:stream/promises';

import type {Logger} from 'pino';

import {isPathWithinDirectory, resolveStoredShelfPath, toClientPath} from '../pathUtils.js';
import type {UploadedShelfFile} from '../types.js';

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
}): Promise<SavedUploadedShelfFile> {
  const targetDirectoryPath = resolveStoredShelfPath(input.uploadsPath);
  const uploadTarget = getAvailableUploadPath(targetDirectoryPath, input.requestedRelativePath);
  const targetFilePath = uploadTarget.absolutePath;

  fs.mkdirSync(path.dirname(targetFilePath), {recursive: true});

  try {
    await pipeline(input.inputStream, fs.createWriteStream(targetFilePath));
    const fileStat = await fs.promises.stat(targetFilePath);

    if (fileStat.size === 0) {
      await fs.promises.rm(targetFilePath, {force: true});
      input.logger.warn({absolutePath: targetFilePath}, 'Removed empty uploaded file');
      throw new EmptyUploadBodyError();
    }

    return {
      absolutePath: targetFilePath,
      fileName: path.basename(targetFilePath),
      size: fileStat.size,
      storedPath: toClientPath(targetFilePath),
      wasRenamed: uploadTarget.candidateIndex > 0,
    };
  } catch (error) {
    await fs.promises.rm(targetFilePath, {force: true});
    throw error;
  }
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

export class UploadPathError extends Error {
  constructor() {
    super('Upload path is invalid.');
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
