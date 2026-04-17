import path from 'node:path';

export const appRootPath = path.resolve(process.cwd());

export function toClientPath(absolutePath: string) {
  const relativePath = path.relative(appRootPath, absolutePath);

  if (relativePath === '') {
    return './';
  }

  if (!relativePath.startsWith('..') && !path.isAbsolute(relativePath)) {
    return toStoredRelativePath(relativePath);
  }

  return toAbsoluteClientPath(absolutePath);
}

export function toStoredRelativePath(relativePath: string) {
  const normalizedRelativePath = relativePath.split(path.sep).join('/').replace(/\/+/g, '/');

  if (!normalizedRelativePath || normalizedRelativePath === '.') {
    return './';
  }

  if (normalizedRelativePath.startsWith('./') || normalizedRelativePath.startsWith('../')) {
    return normalizedRelativePath;
  }

  return `./${normalizedRelativePath}`;
}

export function toAbsoluteClientPath(absolutePath: string) {
  return path.normalize(absolutePath).split(path.sep).join('/');
}

export function resolveStoredShelfPath(storedPath: string) {
  if (!storedPath || storedPath === './' || storedPath === '.') {
    return appRootPath;
  }

  return path.isAbsolute(storedPath) ? path.resolve(storedPath) : path.resolve(appRootPath, storedPath);
}

export function isPathWithinDirectory(directoryPath: string, candidatePath: string) {
  const relativePath = path.relative(directoryPath, candidatePath);

  return relativePath === '' || (!relativePath.startsWith('..') && !path.isAbsolute(relativePath));
}
