import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

test('persists shelf manga reader appearance settings independently from global settings', async () => {
  await withTempDirectory(async (tempDirectoryPath) => {
    const originalCwd = process.cwd();

    try {
      process.chdir(tempDirectoryPath);

      await import('../database.js');
      const {
        deleteShelfMangaReaderAppearanceSettings,
        getMangaReaderAppearanceSettings,
        getShelfMangaReaderAppearanceSettings,
        updateMangaReaderAppearanceSettings,
        updateShelfMangaReaderAppearanceSettings,
      } = await import('./mangaReaderAppearanceSettingsRepository.js');

      assert.deepEqual(getMangaReaderAppearanceSettings(), {
        backgroundColor: 'white',
        pageScale: 100,
      });
      assert.equal(getShelfMangaReaderAppearanceSettings('shelf-a'), null);

      const shelfSettings = {
        backgroundColor: 'black',
        pageScale: 125,
      } as const;

      assert.deepEqual(updateShelfMangaReaderAppearanceSettings('shelf-a', shelfSettings), shelfSettings);
      assert.deepEqual(getShelfMangaReaderAppearanceSettings('shelf-a'), shelfSettings);
      assert.equal(getShelfMangaReaderAppearanceSettings('shelf-b'), null);

      updateMangaReaderAppearanceSettings({
        backgroundColor: 'gray',
        pageScale: 90,
      });

      assert.deepEqual(getShelfMangaReaderAppearanceSettings('shelf-a'), shelfSettings);

      deleteShelfMangaReaderAppearanceSettings('shelf-a');
      assert.equal(getShelfMangaReaderAppearanceSettings('shelf-a'), null);
      deleteShelfMangaReaderAppearanceSettings('shelf-a');
      assert.equal(getShelfMangaReaderAppearanceSettings('shelf-a'), null);
    } finally {
      process.chdir(originalCwd);
    }
  });
});

async function withTempDirectory(callback: (tempDirectoryPath: string) => Promise<void>) {
  const tempDirectoryPath = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'koyomi-manga-reader-appearance-test-'));

  try {
    await callback(tempDirectoryPath);
  } finally {
    await fs.promises.rm(tempDirectoryPath, {force: true, recursive: true});
  }
}
