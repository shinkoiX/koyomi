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
      const {upsertAppSettingJson} = await import('./appSettingsStore.js');

      assert.deepEqual(getMangaReaderAppearanceSettings(), {
        backgroundColor: 'black',
        doubleClickFullscreenMode: true,
        doublePageIncludesCover: false,
        pageLayoutMode: 'adaptive',
        pageScale: 100,
        pageTurnDirection: 'rightToLeft',
        readingMode: 'pageTurn',
      });
      assert.equal(getShelfMangaReaderAppearanceSettings('shelf-a'), null);

      upsertAppSettingJson('manga_reader_appearance_settings', {
        backgroundColor: 'gray',
        pageScale: 90,
      });

      assert.deepEqual(getMangaReaderAppearanceSettings(), {
        backgroundColor: 'gray',
        doubleClickFullscreenMode: true,
        doublePageIncludesCover: false,
        pageLayoutMode: 'adaptive',
        pageScale: 90,
        pageTurnDirection: 'rightToLeft',
        readingMode: 'pageTurn',
      });

      const shelfSettings = {
        backgroundColor: 'black',
        doubleClickFullscreenMode: false,
        doublePageIncludesCover: true,
        pageLayoutMode: 'double',
        pageScale: 125,
        pageTurnDirection: 'leftToRight',
        readingMode: 'scroll',
      } as const;

      assert.deepEqual(updateShelfMangaReaderAppearanceSettings('shelf-a', shelfSettings), shelfSettings);
      assert.deepEqual(getShelfMangaReaderAppearanceSettings('shelf-a'), shelfSettings);
      assert.equal(getShelfMangaReaderAppearanceSettings('shelf-b'), null);

      updateMangaReaderAppearanceSettings({
        backgroundColor: 'gray',
        doubleClickFullscreenMode: true,
        doublePageIncludesCover: false,
        pageLayoutMode: 'single',
        pageScale: 90,
        pageTurnDirection: 'rightToLeft',
        readingMode: 'pageTurn',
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
