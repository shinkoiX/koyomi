import fs from 'node:fs';
import path from 'node:path';

import {
  appRootPath,
  isPathWithinDirectory,
  resolveStoredShelfPath,
} from '../pathUtils.js';

const libraryRootsEnvironmentVariable = 'KOYOMI_LIBRARY_ROOTS';

export class LibraryPathOutsideRootsError extends Error {
  constructor() {
    super('Path must be inside an allowed library root.');
    this.name = 'LibraryPathOutsideRootsError';
  }
}

export function getAllowedLibraryRootPaths() {
  const configuredRoots = process.env[libraryRootsEnvironmentVariable]
    ?.split(',')
    .map((value) => value.trim())
    .filter(Boolean);
  const roots = configuredRoots?.length ? configuredRoots : [appRootPath];

  return roots.map((rootPath) => canonicalizePath(
    path.isAbsolute(rootPath) ? rootPath : path.resolve(appRootPath, rootPath),
  ));
}

export function ensureAllowedLibraryRoots() {
  for (const rootPath of getAllowedLibraryRootPaths()) {
    fs.mkdirSync(rootPath, {recursive: true});
  }
}

export function resolveAllowedLibraryPath(candidatePath: string) {
  const canonicalPath = canonicalizePath(candidatePath);
  const rootPath = getAllowedLibraryRootPaths().find((allowedRootPath) => (
    isPathWithinDirectory(allowedRootPath, canonicalPath)
  ));

  if (!rootPath) {
    throw new LibraryPathOutsideRootsError();
  }

  return {absolutePath: canonicalPath, rootPath};
}

export function resolveAllowedStoredLibraryPath(storedPath: string) {
  return resolveAllowedLibraryPath(resolveStoredShelfPath(storedPath)).absolutePath;
}

function canonicalizePath(candidatePath: string) {
  const resolvedPath = path.resolve(candidatePath);
  let existingAncestorPath = resolvedPath;

  while (!fs.existsSync(existingAncestorPath)) {
    const parentPath = path.dirname(existingAncestorPath);

    if (parentPath === existingAncestorPath) {
      break;
    }

    existingAncestorPath = parentPath;
  }

  const canonicalAncestorPath = fs.realpathSync.native(existingAncestorPath);
  const missingPath = path.relative(existingAncestorPath, resolvedPath);

  return path.resolve(canonicalAncestorPath, missingPath);
}
