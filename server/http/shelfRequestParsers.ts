import path from 'node:path';

import {
  appRootPath,
  toAbsoluteClientPath,
  toStoredRelativePath,
} from '../pathUtils.js';
import {
  getAllowedLibraryRootPaths,
  LibraryPathOutsideRootsError,
  resolveAllowedLibraryPath,
} from '../library/libraryPathPolicy.js';
import type {
  ChunkedUploadCreateInput,
  CreateShelfInput,
  ShelfBookType,
  UpdateShelfInput,
  UploadPreviewCandidate,
} from '../types.js';
import {shelfBookTypes} from '../types.js';

export function parseCreateShelfInput(body: unknown):
  | {success: true; data: CreateShelfInput | UpdateShelfInput}
  | {success: false; error: string} {
  if (!isRecord(body)) {
    return {success: false, error: 'Invalid request body.'};
  }

  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const bookType = body.bookType;
  const watchedPath = parseShelfPathInput(body.watchedPath, {allowEmpty: true});
  const uploadsPath = parseShelfPathInput(body.uploadsPath, {allowEmpty: false});

  if (!name) {
    return {success: false, error: 'Shelf name is required.'};
  }

  if (watchedPath.success === false) {
    return {success: false, error: watchedPath.error};
  }

  if (uploadsPath.success === false) {
    return {success: false, error: uploadsPath.error};
  }

  if (!isShelfBookType(bookType)) {
    return {success: false, error: 'Book type is invalid.'};
  }

  return {
    success: true,
    data: {
      name,
      bookType,
      watchedPath: watchedPath.storedPath,
      uploadsPath: uploadsPath.storedPath,
    },
  };
}

export function parseShelfPathInput(
  value: unknown,
  options: {allowEmpty: boolean},
):
  | {success: true; absolutePath: string; storedPath: string}
  | {success: false; error: string} {
  const rawValue = typeof value === 'string' ? value.trim() : '';

  if (!rawValue) {
    if (options.allowEmpty) {
      return {success: true, absolutePath: getAllowedLibraryRootPaths()[0]!, storedPath: ''};
    }

    return {success: false, error: 'Uploads path is required.'};
  }

  const isAbsolutePath = path.isAbsolute(rawValue);
  const requestedPath = isAbsolutePath ? path.resolve(rawValue) : path.resolve(appRootPath, rawValue);

  try {
    const {absolutePath} = resolveAllowedLibraryPath(requestedPath);

    return {
      success: true,
      absolutePath,
      storedPath: isAbsolutePath ? toAbsoluteClientPath(absolutePath) : toStoredRelativePath(path.relative(appRootPath, absolutePath)),
    };
  } catch (error) {
    if (error instanceof LibraryPathOutsideRootsError) {
      return {success: false, error: error.message};
    }

    throw error;
  }
}

export function getPathQueryValue(value: unknown) {
  return typeof value === 'string' ? value : '';
}

export function parseUploadPreviewInput(body: unknown):
  | {success: true; data: UploadPreviewCandidate[]}
  | {success: false; error: string} {
  if (!isRecord(body) || !Array.isArray(body.items)) {
    return {success: false, error: 'Invalid request body.'};
  }

  const items: UploadPreviewCandidate[] = [];

  for (const item of body.items) {
    if (!isRecord(item)) {
      return {success: false, error: 'Invalid upload preview item.'};
    }

    const relativePath = parsePreviewRelativePath(item.relativePath);
    const size = typeof item.size === 'number' && Number.isSafeInteger(item.size) && item.size >= 0
      ? item.size
      : null;
    const contentHash = typeof item.contentHash === 'string' && /^[a-f0-9]{64}$/i.test(item.contentHash)
      ? item.contentHash.toLowerCase()
      : '';

    if (!relativePath || size === null || contentHash === '') {
      return {success: false, error: 'Invalid upload preview item.'};
    }

    items.push({
      contentHash,
      relativePath,
      size,
    });
  }

  return {success: true, data: items};
}

export function parseChunkedUploadCreateInput(body: unknown):
  | {success: true; data: ChunkedUploadCreateInput}
  | {success: false; error: string} {
  if (!isRecord(body)) {
    return {success: false, error: 'Invalid request body.'};
  }

  const relativePath = parsePreviewRelativePath(body.relativePath);
  const size = typeof body.size === 'number' && Number.isSafeInteger(body.size) && body.size > 0
    ? body.size
    : null;

  if (!relativePath || size === null) {
    return {success: false, error: 'Invalid chunked upload request.'};
  }

  return {
    success: true,
    data: {
      relativePath,
      size,
    },
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function parsePreviewRelativePath(value: unknown) {
  if (typeof value !== 'string') {
    return '';
  }

  const normalizedPath = value.trim().replace(/\\/g, '/').replace(/\/+/g, '/');

  if (
    !normalizedPath ||
    normalizedPath.includes('\0') ||
    normalizedPath.startsWith('/') ||
    normalizedPath.startsWith('./') ||
    normalizedPath.startsWith('../') ||
    /^[A-Za-z]:\//.test(normalizedPath)
  ) {
    return '';
  }

  const segments = normalizedPath.split('/');

  if (segments.some((segment) => !segment || segment === '.' || segment === '..')) {
    return '';
  }

  return segments.join('/');
}

function isShelfBookType(value: unknown): value is ShelfBookType {
  return typeof value === 'string' && shelfBookTypes.includes(value as ShelfBookType);
}
