import fs from 'node:fs';
import path from 'node:path';

import {toClientPath} from '../pathUtils.js';
import type {DirectoryBrowseResult} from '../types.js';

export function browseDirectories(requestedAbsolutePath: string): DirectoryBrowseResult {
  const currentAbsolutePath = findNearestExistingDirectory(requestedAbsolutePath);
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

  const filesystemRoot = path.parse(currentAbsolutePath).root;

  return {
    currentPath,
    directories,
    parentPath: currentAbsolutePath === filesystemRoot ? null : toClientPath(path.dirname(currentAbsolutePath)),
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
