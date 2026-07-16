import fs from 'node:fs';
import path from 'node:path';

import {resolveAllowedLibraryPath} from '../library/libraryPathPolicy.js';
import {toClientPath} from '../pathUtils.js';
import type {DirectoryBrowseResult} from '../types.js';

export function browseDirectories(requestedAbsolutePath: string): DirectoryBrowseResult {
  const requestedPath = resolveAllowedLibraryPath(requestedAbsolutePath);
  const currentAbsolutePath = findNearestExistingDirectory(requestedPath.absolutePath);
  const {rootPath} = resolveAllowedLibraryPath(currentAbsolutePath);
  const currentPath = toClientPath(currentAbsolutePath);
  const directories = fs
    .readdirSync(currentAbsolutePath, {withFileTypes: true})
    .filter((entry) => entry.isDirectory())
    .sort((left, right) => left.name.localeCompare(right.name))
    .map((entry) => {
      const entryAbsolutePath = path.join(currentAbsolutePath, entry.name);

      return {
        name: entry.name,
        relativePath: toClientPath(entryAbsolutePath),
      };
    });

  return {
    currentPath,
    directories,
    parentPath: currentAbsolutePath === rootPath ? null : toClientPath(path.dirname(currentAbsolutePath)),
  };
}

function findNearestExistingDirectory(startAbsolutePath: string) {
  let currentAbsolutePath = startAbsolutePath;

  while (true) {
    if (fs.existsSync(currentAbsolutePath) && fs.statSync(currentAbsolutePath).isDirectory()) {
      return currentAbsolutePath;
    }

    const parentAbsolutePath = path.dirname(currentAbsolutePath);

    if (parentAbsolutePath === currentAbsolutePath) {
      return currentAbsolutePath;
    }

    currentAbsolutePath = parentAbsolutePath;
  }
}
