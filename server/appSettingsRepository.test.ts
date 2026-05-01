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
        updateReaderCacheSettings,
      } = await import('./settings/readerCacheSettingsRepository.js');
      const {
        getReaderSelectionMenuSettings,
        updateReaderSelectionMenuSettings,
      } = await import('./settings/readerSelectionMenuSettingsRepository.js');
      const {
        getPluginSettings,
        updatePluginSettings,
      } = await import('./settings/pluginSettingsRepository.js');
      const {
        getTranslationSettingsStatus,
        updateTranslationSettings,
      } = await import('./settings/translationSettingsRepository.js');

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
        actions: [
          {enabled: true, id: 'copy'},
          {enabled: true, id: 'search'},
          {enabled: true, id: 'chatgpt'},
          {enabled: true, id: 'share'},
          {enabled: true, id: 'translate'},
        ],
        chatGptPrompt: 'Translate to ZH',
      });

      assert.deepEqual(getTranslationSettingsStatus(), {
        apiKeyConfigured: false,
        apiKeyMasked: '',
        baseUrl: '',
        deeplxApiKeyConfigured: false,
        deeplxApiKeyMasked: '',
        deeplxBaseUrl: '',
        fullTextLoggingEnabled: false,
        model: 'gpt-5.5',
        openAiApiKeyConfigured: false,
        openAiApiKeyMasked: '',
        openAiBaseUrl: '',
        provider: 'none',
        targetLang: 'ZH',
      });

      assert.deepEqual(getPluginSettings(), {
        enabledPluginIds: ['local-epub'],
      });

      const updatedPluginSettings = updatePluginSettings({
        enabledPluginIds: [],
      });

      assert.deepEqual(updatedPluginSettings, {
        enabledPluginIds: ['local-epub'],
      });
      assert.deepEqual(getPluginSettings(), updatedPluginSettings);

      database.prepare(`
        UPDATE app_settings
        SET value_json = ?, updated_at = ?
        WHERE key = ?
      `).run(
        JSON.stringify({enabledPluginIds: ['unknown-plugin', 'local-epub']}),
        new Date().toISOString(),
        'plugin_settings',
      );

      assert.deepEqual(getPluginSettings(), {
        enabledPluginIds: ['local-epub'],
      });

      const updatedSelectionMenuSettings = updateReaderSelectionMenuSettings({
        actions: [
          {enabled: true, id: 'chatgpt'},
          {enabled: false, id: 'copy'},
          {enabled: true, id: 'search'},
          {enabled: false, id: 'share'},
          {enabled: true, id: 'translate'},
        ],
        chatGptPrompt: 'Explain in Japanese',
      });

      assert.deepEqual(updatedSelectionMenuSettings, {
        actions: [
          {enabled: true, id: 'chatgpt'},
          {enabled: false, id: 'copy'},
          {enabled: true, id: 'search'},
          {enabled: false, id: 'share'},
          {enabled: true, id: 'translate'},
        ],
        chatGptPrompt: 'Explain in Japanese',
      });
      assert.deepEqual(getReaderSelectionMenuSettings(), updatedSelectionMenuSettings);

      database.prepare(`
        UPDATE app_settings
        SET value_json = ?, updated_at = ?
        WHERE key = ?
      `).run(
        JSON.stringify({chatGptPrompt: 'Legacy prompt'}),
        new Date().toISOString(),
        'reader_selection_menu_settings',
      );

      assert.deepEqual(getReaderSelectionMenuSettings(), {
        actions: [
          {enabled: true, id: 'copy'},
          {enabled: true, id: 'search'},
          {enabled: true, id: 'chatgpt'},
          {enabled: true, id: 'share'},
          {enabled: true, id: 'translate'},
        ],
        chatGptPrompt: 'Legacy prompt',
      });

      database.prepare(`
        UPDATE app_settings
        SET value_json = ?, updated_at = ?
        WHERE key = ?
      `).run(
        JSON.stringify({
          actions: [
            {enabled: false, id: 'copy'},
            {enabled: false, id: 'search'},
            {enabled: false, id: 'chatgpt'},
            {enabled: false, id: 'share'},
            {enabled: false, id: 'translate'},
          ],
          chatGptPrompt: 'Invalid actions',
        }),
        new Date().toISOString(),
        'reader_selection_menu_settings',
      );

      assert.deepEqual(getReaderSelectionMenuSettings(), {
        actions: [
          {enabled: true, id: 'copy'},
          {enabled: true, id: 'search'},
          {enabled: true, id: 'chatgpt'},
          {enabled: true, id: 'share'},
          {enabled: true, id: 'translate'},
        ],
        chatGptPrompt: 'Invalid actions',
      });

      process.env.KOYOMI_SECRET_KEY = 'translation-settings-test-secret';
      const updatedTranslationSettings = updateTranslationSettings({
        apiKey: 'sk-test',
        baseUrl: 'https://api.openai.example/v1/',
        fullTextLoggingEnabled: true,
        model: 'gpt-5.5',
        provider: 'openai',
        targetLang: 'ZH',
      });

      assert.deepEqual(updatedTranslationSettings, {
        apiKeyConfigured: true,
        apiKeyMasked: 'Configured',
        baseUrl: 'https://api.openai.example/v1',
        deeplxApiKeyConfigured: false,
        deeplxApiKeyMasked: '',
        deeplxBaseUrl: '',
        fullTextLoggingEnabled: true,
        model: 'gpt-5.5',
        openAiApiKeyConfigured: true,
        openAiApiKeyMasked: 'Configured',
        openAiBaseUrl: 'https://api.openai.example/v1',
        provider: 'openai',
        targetLang: 'ZH',
      });

      assert.deepEqual(updateTranslationSettings({
        baseUrl: 'https://api.openai.example/v1',
        fullTextLoggingEnabled: false,
        model: 'gpt-5.5',
        provider: 'openai',
        targetLang: 'ZH',
      }), {
        apiKeyConfigured: true,
        apiKeyMasked: 'Configured',
        baseUrl: 'https://api.openai.example/v1',
        deeplxApiKeyConfigured: false,
        deeplxApiKeyMasked: '',
        deeplxBaseUrl: '',
        fullTextLoggingEnabled: false,
        model: 'gpt-5.5',
        openAiApiKeyConfigured: true,
        openAiApiKeyMasked: 'Configured',
        openAiBaseUrl: 'https://api.openai.example/v1',
        provider: 'openai',
        targetLang: 'ZH',
      });

      assert.deepEqual(updateTranslationSettings({
        apiKey: 'deeplx-key',
        baseUrl: 'https://deeplx.example/',
        fullTextLoggingEnabled: false,
        model: 'gpt-5.5',
        provider: 'deeplx',
        targetLang: 'JA',
      }), {
        apiKeyConfigured: true,
        apiKeyMasked: 'Configured',
        baseUrl: 'https://deeplx.example',
        deeplxApiKeyConfigured: true,
        deeplxApiKeyMasked: 'Configured',
        deeplxBaseUrl: 'https://deeplx.example',
        fullTextLoggingEnabled: false,
        model: 'gpt-5.5',
        openAiApiKeyConfigured: true,
        openAiApiKeyMasked: 'Configured',
        openAiBaseUrl: 'https://api.openai.example/v1',
        provider: 'deeplx',
        targetLang: 'JA',
      });

      assert.deepEqual(updateTranslationSettings({
        baseUrl: 'https://api.openai.example/v1',
        fullTextLoggingEnabled: false,
        model: 'gpt-5.5',
        provider: 'openai',
        targetLang: 'JA',
      }), {
        apiKeyConfigured: true,
        apiKeyMasked: 'Configured',
        baseUrl: 'https://api.openai.example/v1',
        deeplxApiKeyConfigured: true,
        deeplxApiKeyMasked: 'Configured',
        deeplxBaseUrl: 'https://deeplx.example',
        fullTextLoggingEnabled: false,
        model: 'gpt-5.5',
        openAiApiKeyConfigured: true,
        openAiApiKeyMasked: 'Configured',
        openAiBaseUrl: 'https://api.openai.example/v1',
        provider: 'openai',
        targetLang: 'JA',
      });

      database.prepare(`
        UPDATE app_settings
        SET value_json = ?, updated_at = ?
        WHERE key = ?
      `).run('{"chatGptPrompt":', new Date().toISOString(), 'reader_selection_menu_settings');

      assert.deepEqual(getReaderSelectionMenuSettings(), {
        actions: [
          {enabled: true, id: 'copy'},
          {enabled: true, id: 'search'},
          {enabled: true, id: 'chatgpt'},
          {enabled: true, id: 'share'},
          {enabled: true, id: 'translate'},
        ],
        chatGptPrompt: 'Translate to ZH',
      });

      database.prepare(`
        UPDATE app_settings
        SET value_json = ?, updated_at = ?
        WHERE key = ?
      `).run('{"enabledPluginIds":', new Date().toISOString(), 'plugin_settings');

      assert.deepEqual(getPluginSettings(), {
        enabledPluginIds: ['local-epub'],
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
