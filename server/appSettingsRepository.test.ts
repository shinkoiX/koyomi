import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

test('reads default app settings and persists updates in the database', async () => {
  await withTempDirectory(async (tempDirectoryPath) => {
    const originalCwd = process.cwd();

    try {
      process.chdir(tempDirectoryPath);

      const {database} = await import('./database.js');
      const {
        getReaderCacheSettings,
        getReaderSelectionMenuSettings,
        updateReaderCacheSettings,
        updateReaderSelectionMenuSettings,
      } = await import('./appSettingsRepository.js');

      assert.deepEqual(getReaderCacheSettings(), {
        imageCacheLimitMb: 50,
        textCacheLimitMb: 20,
        preloadAheadChapterCount: 10,
        preloadBehindChapterCount: 5,
        imageWarmAheadChapterCount: 4,
        imageKeepBehindChapterCount: 2,
      });

      const updatedCacheSettings = updateReaderCacheSettings({
        imageCacheLimitMb: -1,
        textCacheLimitMb: 32,
        preloadAheadChapterCount: 12,
        preloadBehindChapterCount: 6,
        imageWarmAheadChapterCount: 5,
        imageKeepBehindChapterCount: 3,
      });

      assert.deepEqual(updatedCacheSettings, {
        imageCacheLimitMb: -1,
        textCacheLimitMb: 32,
        preloadAheadChapterCount: 12,
        preloadBehindChapterCount: 6,
        imageWarmAheadChapterCount: 5,
        imageKeepBehindChapterCount: 3,
      });
      assert.deepEqual(getReaderCacheSettings(), updatedCacheSettings);

      assert.deepEqual(getReaderSelectionMenuSettings(), {
        chatGptPrompt: 'Translate to ZH',
      });

      const updatedSelectionMenuSettings = updateReaderSelectionMenuSettings({
        chatGptPrompt: 'Explain in Japanese',
      });

      assert.deepEqual(updatedSelectionMenuSettings, {
        chatGptPrompt: 'Explain in Japanese',
      });
      assert.deepEqual(getReaderSelectionMenuSettings(), updatedSelectionMenuSettings);

      database.prepare(`
        UPDATE app_settings
        SET value_json = ?, updated_at = ?
        WHERE key = ?
      `).run('{"chatGptPrompt":', new Date().toISOString(), 'reader_selection_menu_settings');

      assert.deepEqual(getReaderSelectionMenuSettings(), {
        chatGptPrompt: 'Translate to ZH',
      });
    } finally {
      process.chdir(originalCwd);
    }
  });
});

async function withTempDirectory(callback: (tempDirectoryPath: string) => Promise<void>) {
  const tempDirectoryPath = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'koyomi-app-settings-test-'));

  try {
    await callback(tempDirectoryPath);
  } finally {
    await fs.promises.rm(tempDirectoryPath, {force: true, recursive: true});
  }
}
