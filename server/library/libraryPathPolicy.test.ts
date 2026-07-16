import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import {browseDirectories} from '../http/directoryBrowser.js';
import {
  LibraryPathOutsideRootsError,
  resolveAllowedLibraryPath,
} from './libraryPathPolicy.js';

test('allows paths inside configured library roots and bounds directory navigation', async () => {
  await withLibraryRoot(async (libraryRootPath) => {
    const childPath = path.join(libraryRootPath, 'books');
    await fs.promises.mkdir(childPath);
    const canonicalLibraryRootPath = await fs.promises.realpath(libraryRootPath);
    const canonicalChildPath = await fs.promises.realpath(childPath);

    assert.equal(resolveAllowedLibraryPath(childPath).absolutePath, canonicalChildPath);
    assert.equal(browseDirectories(libraryRootPath).parentPath, null);
    assert.equal(browseDirectories(childPath).parentPath, canonicalLibraryRootPath);
  });
});

test('rejects paths outside configured library roots, including symlink escapes', async () => {
  await withLibraryRoot(async (libraryRootPath, tempDirectoryPath) => {
    const outsidePath = path.join(tempDirectoryPath, 'outside');
    const symlinkPath = path.join(libraryRootPath, 'outside-link');
    await fs.promises.mkdir(outsidePath);
    await fs.promises.symlink(outsidePath, symlinkPath);

    assert.throws(() => resolveAllowedLibraryPath(outsidePath), LibraryPathOutsideRootsError);
    assert.throws(() => resolveAllowedLibraryPath(symlinkPath), LibraryPathOutsideRootsError);
  });
});

async function withLibraryRoot(
  callback: (libraryRootPath: string, tempDirectoryPath: string) => Promise<void>,
) {
  const previousValue = process.env.KOYOMI_LIBRARY_ROOTS;
  const tempDirectoryPath = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'koyomi-library-root-test-'));
  const libraryRootPath = path.join(tempDirectoryPath, 'library');
  await fs.promises.mkdir(libraryRootPath);
  process.env.KOYOMI_LIBRARY_ROOTS = libraryRootPath;

  try {
    await callback(libraryRootPath, tempDirectoryPath);
  } finally {
    if (previousValue === undefined) {
      delete process.env.KOYOMI_LIBRARY_ROOTS;
    } else {
      process.env.KOYOMI_LIBRARY_ROOTS = previousValue;
    }

    await fs.promises.rm(tempDirectoryPath, {force: true, recursive: true});
  }
}
