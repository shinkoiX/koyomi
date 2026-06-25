import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

test('persists shelf reader appearance settings independently from global settings', async () => {
  await withTempDirectory(async (tempDirectoryPath) => {
    const originalCwd = process.cwd();

    try {
      process.chdir(tempDirectoryPath);

      await import('../database.js');
      const {
        deleteShelfReaderAppearanceSettings,
        getReaderAppearanceSettings,
        getShelfReaderAppearanceSettings,
        updateReaderAppearanceSettings,
        updateShelfReaderAppearanceSettings,
      } = await import('./readerAppearanceSettingsRepository.js');

      assert.equal(getShelfReaderAppearanceSettings('shelf-a'), null);

      const globalSettings = getReaderAppearanceSettings();
      const shelfSettings = {
        ...globalSettings,
        fontSize: 21,
        horizontalScrollMargins: {
          left: 2,
          locked: false,
          right: 3,
        },
        readingDirection: 'vertical',
        readingMode: 'pageTurn',
        verticalScrollMargins: {
          bottom: 5,
          locked: false,
          top: 6,
        },
      } as const;

      assert.deepEqual(updateShelfReaderAppearanceSettings('shelf-a', shelfSettings), shelfSettings);
      assert.deepEqual(getShelfReaderAppearanceSettings('shelf-a'), shelfSettings);
      assert.equal(getShelfReaderAppearanceSettings('shelf-b'), null);

      updateReaderAppearanceSettings({
        ...globalSettings,
        fontSize: 14,
      });

      assert.deepEqual(getShelfReaderAppearanceSettings('shelf-a'), shelfSettings);

      deleteShelfReaderAppearanceSettings('shelf-a');
      assert.equal(getShelfReaderAppearanceSettings('shelf-a'), null);
      deleteShelfReaderAppearanceSettings('shelf-a');
      assert.equal(getShelfReaderAppearanceSettings('shelf-a'), null);
    } finally {
      process.chdir(originalCwd);
    }
  });
});

async function withTempDirectory(callback: (tempDirectoryPath: string) => Promise<void>) {
  const tempDirectoryPath = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'koyomi-reader-appearance-test-'));

  try {
    await callback(tempDirectoryPath);
  } finally {
    await fs.promises.rm(tempDirectoryPath, {force: true, recursive: true});
  }
}
