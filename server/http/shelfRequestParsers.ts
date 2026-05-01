import path from 'node:path';

import {
  appRootPath,
  toAbsoluteClientPath,
  toStoredRelativePath,
} from '../pathUtils.js';
import type {
  CreateShelfInput,
  ShelfBookType,
  UpdateShelfInput,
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
      return {success: true, absolutePath: appRootPath, storedPath: ''};
    }

    return {success: false, error: 'Uploads path is required.'};
  }

  const isAbsolutePath = path.isAbsolute(rawValue);
  const resolvedPath = isAbsolutePath ? path.resolve(rawValue) : path.resolve(appRootPath, rawValue);

  return {
    success: true,
    absolutePath: resolvedPath,
    storedPath: isAbsolutePath ? toAbsoluteClientPath(resolvedPath) : toStoredRelativePath(rawValue),
  };
}

export function getPathQueryValue(value: unknown) {
  return typeof value === 'string' ? value : '';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isShelfBookType(value: unknown): value is ShelfBookType {
  return typeof value === 'string' && shelfBookTypes.includes(value as ShelfBookType);
}
