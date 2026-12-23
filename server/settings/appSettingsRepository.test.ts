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

      const {database} = await import('../database.js');
      const {
        getReaderAppearanceSettings,
        updateReaderAppearanceSettings,
      } = await import('./readerAppearanceSettingsRepository.js');
      const {
        getReaderCacheSettings,
        updateReaderCacheSettings,
      } = await import('./readerCacheSettingsRepository.js');
      const {
        parseReaderAppearanceSettingsInput,
      } = await import('../http/settingsRequestParsers.js');
      const {
        upsertAppSettingJson,
      } = await import('./appSettingsStore.js');
      const {
        getReaderSelectionMenuSettings,
        updateReaderSelectionMenuSettings,
      } = await import('./readerSelectionMenuSettingsRepository.js');
      const {
        getPluginSettings,
        updatePluginSettings,
      } = await import('./pluginSettingsRepository.js');
      const {
        getTranslationSettingsStatus,
        updateTranslationSettings,
      } = await import('./translationSettingsRepository.js');

      assert.deepEqual(getReaderCacheSettings(), {
        imageCacheLimitMb: 50,
        textCacheLimitMb: 20,
        preloadAheadChapterCount: 10,
        preloadBehindChapterCount: 5,
        imageWarmAheadChapterCount: 4,
        imageKeepBehindChapterCount: 2,
        mangaPreloadAheadPageCount: 6,
        mangaKeepBehindPageCount: 2,
      });

      upsertAppSettingJson('reader_cache_settings', {
        imageCacheLimitMb: 64,
        textCacheLimitMb: 24,
        preloadAheadChapterCount: 8,
        preloadBehindChapterCount: 4,
        imageWarmAheadChapterCount: 3,
        imageKeepBehindChapterCount: 1,
      });

      assert.deepEqual(getReaderCacheSettings(), {
        imageCacheLimitMb: 64,
        textCacheLimitMb: 24,
        preloadAheadChapterCount: 8,
        preloadBehindChapterCount: 4,
        imageWarmAheadChapterCount: 3,
        imageKeepBehindChapterCount: 1,
        mangaPreloadAheadPageCount: 6,
        mangaKeepBehindPageCount: 2,
      });

      assert.deepEqual(getReaderAppearanceSettings(), {
        backgroundColor: 'light',
        contentWidth: 42,
        fontFamily: 'serif',
        fontSize: 18,
        doubleClickFullscreenMode: true,
        horizontalPageTurnMargins: {
          bottom: 4,
          horizontalLocked: true,
          left: 1.5,
          right: 1.5,
          top: 4,
          verticalLocked: true,
        },
        horizontalScrollMargins: {
          left: 1.5,
          locked: true,
          right: 1.5,
        },
        letterSpacing: 0,
        lineHeight: 1.75,
        paragraphSpacing: 0,
        readingDirection: 'horizontal',
        readingMode: 'scroll',
        textColor: 'primary',
        verticalPageTurnMargins: {
          bottom: 4,
          horizontalLocked: true,
          left: 1.5,
          right: 1.5,
          top: 4,
          verticalLocked: true,
        },
        verticalScrollMargins: {
          bottom: 4,
          locked: true,
          top: 4,
        },
      });

      upsertAppSettingJson('reader_appearance_settings', {
        backgroundColor: 'warm',
        contentWidth: 48,
        fontFamily: 'sans',
        fontSize: 22,
        horizontalMarginLeft: 7,
        horizontalMarginRight: 8,
        horizontalMarginsLocked: false,
        letterSpacing: 0.04,
        lineHeight: 1.9,
        paragraphSpacing: 2.5,
        readingDirection: 'vertical',
        readingMode: 'pageTurn',
        textColor: 'secondary',
        verticalMarginBottom: 9,
        verticalMarginsLocked: false,
        verticalMarginTop: 10,
      });

      const normalizedLegacyAppearanceSettings = getReaderAppearanceSettings();
      assert.equal(normalizedLegacyAppearanceSettings.fontSize, 22);
      assert.equal(normalizedLegacyAppearanceSettings.doubleClickFullscreenMode, true);
      assert.equal(normalizedLegacyAppearanceSettings.readingDirection, 'vertical');
      assert.equal(normalizedLegacyAppearanceSettings.readingMode, 'pageTurn');
      assert.deepEqual(normalizedLegacyAppearanceSettings.horizontalScrollMargins, {
        left: 1.5,
        locked: true,
        right: 1.5,
      });
      assert.deepEqual(normalizedLegacyAppearanceSettings.horizontalPageTurnMargins, {
        bottom: 4,
        horizontalLocked: true,
        left: 1.5,
        right: 1.5,
        top: 4,
        verticalLocked: true,
      });
      assert.deepEqual(normalizedLegacyAppearanceSettings.verticalPageTurnMargins, {
        bottom: 4,
        horizontalLocked: true,
        left: 1.5,
        right: 1.5,
        top: 4,
        verticalLocked: true,
      });
      assert.deepEqual(normalizedLegacyAppearanceSettings.verticalScrollMargins, {
        bottom: 4,
        locked: true,
        top: 4,
      });

      const nextAppearanceSettings = {
        backgroundColor: 'warm',
        contentWidth: 48,
        fontFamily: 'sans',
        fontSize: 20,
        doubleClickFullscreenMode: false,
        horizontalPageTurnMargins: {
          bottom: 4,
          horizontalLocked: false,
          left: 1,
          right: 2,
          top: 3,
          verticalLocked: false,
        },
        horizontalScrollMargins: {
          left: 2,
          locked: false,
          right: 3,
        },
        letterSpacing: 0.04,
        lineHeight: 1.9,
        paragraphSpacing: 2.5,
        readingDirection: 'vertical',
        readingMode: 'pageTurn',
        textColor: 'secondary',
        verticalPageTurnMargins: {
          bottom: 8,
          horizontalLocked: true,
          left: 5,
          right: 6,
          top: 7,
          verticalLocked: false,
        },
        verticalScrollMargins: {
          bottom: 5,
          locked: false,
          top: 6,
        },
      } as const;
      const updatedAppearanceSettings = updateReaderAppearanceSettings(nextAppearanceSettings);

      assert.deepEqual(updatedAppearanceSettings, nextAppearanceSettings);
      assert.deepEqual(getReaderAppearanceSettings(), updatedAppearanceSettings);

      assert.deepEqual(parseReaderAppearanceSettingsInput({
        ...updatedAppearanceSettings,
        fontSize: 40,
      }), {
        success: false,
        error: 'Reader appearance numeric settings are out of range.',
      });

      assert.deepEqual(parseReaderAppearanceSettingsInput({
        ...updatedAppearanceSettings,
        readingDirection: 'diagonal',
      }), {
        success: false,
        error: 'Reader reading direction is invalid.',
      });

      assert.deepEqual(parseReaderAppearanceSettingsInput({
        ...updatedAppearanceSettings,
        readingMode: 'book',
      }), {
        success: false,
        error: 'Reader reading mode is invalid.',
      });

      assert.deepEqual(parseReaderAppearanceSettingsInput({
        ...updatedAppearanceSettings,
        doubleClickFullscreenMode: 'yes',
      }), {
        success: false,
        error: 'Reader double-click fullscreen setting is invalid.',
      });

      assert.deepEqual(parseReaderAppearanceSettingsInput({
        backgroundColor: 'warm',
        contentWidth: 48,
        fontFamily: 'sans',
        fontSize: 20,
        horizontalMarginLeft: 2,
        horizontalMarginRight: 3,
        horizontalMarginsLocked: false,
        letterSpacing: 0.04,
        lineHeight: 1.9,
        paragraphSpacing: 2.5,
        readingDirection: 'vertical',
        readingMode: 'pageTurn',
        textColor: 'secondary',
        verticalMarginBottom: 5,
        verticalMarginsLocked: false,
        verticalMarginTop: 6,
      }), {
        success: false,
        error: 'Reader margin settings are invalid.',
      });

      const updatedCacheSettings = updateReaderCacheSettings({
        imageCacheLimitMb: -1,
        textCacheLimitMb: 32,
        preloadAheadChapterCount: 12,
        preloadBehindChapterCount: 6,
        imageWarmAheadChapterCount: 5,
        imageKeepBehindChapterCount: 3,
        mangaPreloadAheadPageCount: 8,
        mangaKeepBehindPageCount: 4,
      });

      assert.deepEqual(updatedCacheSettings, {
        imageCacheLimitMb: -1,
        textCacheLimitMb: 32,
        preloadAheadChapterCount: 12,
        preloadBehindChapterCount: 6,
        imageWarmAheadChapterCount: 5,
        imageKeepBehindChapterCount: 3,
        mangaPreloadAheadPageCount: 8,
        mangaKeepBehindPageCount: 4,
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
        defaultModel: '',
        deeplxApiKeyConfigured: false,
        deeplxApiKeyMasked: '',
        deeplxBaseUrl: '',
        geminiApiKeyConfigured: false,
        geminiApiKeyMasked: '',
        geminiBaseUrl: '',
        geminiDefaultModel: '',
        geminiModels: [],
        models: [],
        openAiApiKeyConfigured: false,
        openAiApiKeyMasked: '',
        openAiBaseUrl: '',
        openAiDefaultModel: '',
        openAiModels: [],
        provider: 'none',
        targetLang: 'ZH',
      });

      assert.deepEqual(getPluginSettings(), {
        enabledPluginIds: ['local-epub', 'local-metadata'],
      });

      const updatedPluginSettings = updatePluginSettings({
        enabledPluginIds: [],
      });

      assert.deepEqual(updatedPluginSettings, {
        enabledPluginIds: ['local-epub', 'local-metadata'],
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
        enabledPluginIds: ['local-epub', 'local-metadata'],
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
      const emptyTranslationInput = {
        apiKey: 'sk-test',
        baseUrl: 'https://api.example/v1',
        defaultModel: '',
        models: [],
        provider: 'openai' as const,
        targetLang: 'ZH',
      };
      assert.throws(() => updateTranslationSettings(emptyTranslationInput), /At least one translation model is required/);
      assert.throws(() => updateTranslationSettings({
        ...emptyTranslationInput,
        models: ['my-model@high'],
      }), /Default translation model is required/);
      const disabledSettings = updateTranslationSettings({...emptyTranslationInput, provider: 'none'});
      assert.equal(disabledSettings.defaultModel, '');
      assert.deepEqual(disabledSettings.models, []);

      const firstDeepLxSettings = updateTranslationSettings({...emptyTranslationInput, provider: 'deeplx'});
      assert.equal(firstDeepLxSettings.provider, 'deeplx');
      assert.equal(firstDeepLxSettings.defaultModel, '');
      assert.deepEqual(firstDeepLxSettings.models, []);
      assert.deepEqual(getTranslationSettingsStatus(), firstDeepLxSettings);
      upsertAppSettingJson('translation_settings', {});

      const updatedTranslationSettings = updateTranslationSettings({
        apiKey: 'sk-test',
        baseUrl: 'https://api.openai.example/v1/',
        defaultModel: 'gpt-5.5',
        models: ['gpt-5.5'],
        provider: 'openai',
        targetLang: 'ZH',
      });

      assert.deepEqual(updatedTranslationSettings, {
        apiKeyConfigured: true,
        apiKeyMasked: 'Configured',
        baseUrl: 'https://api.openai.example/v1',
        defaultModel: 'gpt-5.5',
        deeplxApiKeyConfigured: false,
        deeplxApiKeyMasked: '',
        deeplxBaseUrl: '',
        geminiApiKeyConfigured: false,
        geminiApiKeyMasked: '',
        geminiBaseUrl: '',
        geminiDefaultModel: '',
        geminiModels: [],
        models: ['gpt-5.5'],
        openAiApiKeyConfigured: true,
        openAiApiKeyMasked: 'Configured',
        openAiBaseUrl: 'https://api.openai.example/v1',
        openAiDefaultModel: 'gpt-5.5',
        openAiModels: ['gpt-5.5'],
        provider: 'openai',
        targetLang: 'ZH',
      });

      assert.deepEqual(updateTranslationSettings({
        baseUrl: 'https://api.openai.example/v1',
        defaultModel: 'gpt-5.5',
        models: ['gpt-5.5'],
        provider: 'openai',
        targetLang: 'ZH',
      }), {
        apiKeyConfigured: true,
        apiKeyMasked: 'Configured',
        baseUrl: 'https://api.openai.example/v1',
        defaultModel: 'gpt-5.5',
        deeplxApiKeyConfigured: false,
        deeplxApiKeyMasked: '',
        deeplxBaseUrl: '',
        geminiApiKeyConfigured: false,
        geminiApiKeyMasked: '',
        geminiBaseUrl: '',
        geminiDefaultModel: '',
        geminiModels: [],
        models: ['gpt-5.5'],
        openAiApiKeyConfigured: true,
        openAiApiKeyMasked: 'Configured',
        openAiBaseUrl: 'https://api.openai.example/v1',
        openAiDefaultModel: 'gpt-5.5',
        openAiModels: ['gpt-5.5'],
        provider: 'openai',
        targetLang: 'ZH',
      });

      assert.deepEqual(updateTranslationSettings({
        apiKey: 'gemini-key',
        baseUrl: 'https://generativelanguage.googleapis.com/v1beta/',
        defaultModel: 'gemini-2.5-flash',
        models: ['gemini-2.5-flash', 'gemini-2.5-pro'],
        provider: 'gemini',
        targetLang: 'ZH',
      }), {
        apiKeyConfigured: true,
        apiKeyMasked: 'Configured',
        baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
        defaultModel: 'gemini-2.5-flash',
        deeplxApiKeyConfigured: false,
        deeplxApiKeyMasked: '',
        deeplxBaseUrl: '',
        geminiApiKeyConfigured: true,
        geminiApiKeyMasked: 'Configured',
        geminiBaseUrl: 'https://generativelanguage.googleapis.com/v1beta',
        geminiDefaultModel: 'gemini-2.5-flash',
        geminiModels: ['gemini-2.5-flash', 'gemini-2.5-pro'],
        models: ['gemini-2.5-flash', 'gemini-2.5-pro'],
        openAiApiKeyConfigured: true,
        openAiApiKeyMasked: 'Configured',
        openAiBaseUrl: 'https://api.openai.example/v1',
        openAiDefaultModel: 'gpt-5.5',
        openAiModels: ['gpt-5.5'],
        provider: 'gemini',
        targetLang: 'ZH',
      });

      assert.deepEqual(updateTranslationSettings({
        apiKey: 'deeplx-key',
        baseUrl: 'https://deeplx.example/',
        defaultModel: 'gpt-5.5',
        models: ['gpt-5.5'],
        provider: 'deeplx',
        targetLang: 'JA',
      }), {
        apiKeyConfigured: true,
        apiKeyMasked: 'Configured',
        baseUrl: 'https://deeplx.example',
        defaultModel: 'gpt-5.5',
        deeplxApiKeyConfigured: true,
        deeplxApiKeyMasked: 'Configured',
        deeplxBaseUrl: 'https://deeplx.example',
        geminiApiKeyConfigured: true,
        geminiApiKeyMasked: 'Configured',
        geminiBaseUrl: 'https://generativelanguage.googleapis.com/v1beta',
        geminiDefaultModel: 'gemini-2.5-flash',
        geminiModels: ['gemini-2.5-flash', 'gemini-2.5-pro'],
        models: ['gpt-5.5'],
        openAiApiKeyConfigured: true,
        openAiApiKeyMasked: 'Configured',
        openAiBaseUrl: 'https://api.openai.example/v1',
        openAiDefaultModel: 'gpt-5.5',
        openAiModels: ['gpt-5.5'],
        provider: 'deeplx',
        targetLang: 'JA',
      });

      assert.deepEqual(updateTranslationSettings({
        baseUrl: 'https://api.openai.example/v1',
        defaultModel: 'gpt-5.5',
        models: ['gpt-5.5'],
        provider: 'openai',
        targetLang: 'JA',
      }), {
        apiKeyConfigured: true,
        apiKeyMasked: 'Configured',
        baseUrl: 'https://api.openai.example/v1',
        defaultModel: 'gpt-5.5',
        deeplxApiKeyConfigured: true,
        deeplxApiKeyMasked: 'Configured',
        deeplxBaseUrl: 'https://deeplx.example',
        geminiApiKeyConfigured: true,
        geminiApiKeyMasked: 'Configured',
        geminiBaseUrl: 'https://generativelanguage.googleapis.com/v1beta',
        geminiDefaultModel: 'gemini-2.5-flash',
        geminiModels: ['gemini-2.5-flash', 'gemini-2.5-pro'],
        models: ['gpt-5.5'],
        openAiApiKeyConfigured: true,
        openAiApiKeyMasked: 'Configured',
        openAiBaseUrl: 'https://api.openai.example/v1',
        openAiDefaultModel: 'gpt-5.5',
        openAiModels: ['gpt-5.5'],
        provider: 'openai',
        targetLang: 'JA',
      });

      assert.throws(() => updateTranslationSettings({
        baseUrl: 'https://api.openai.example/v1',
        defaultModel: 'gpt-5.5',
        models: ['gpt-5.5', ' gpt-5.5 '],
        provider: 'openai',
        targetLang: 'ZH',
      }), /Translation model names must be unique/);

      assert.throws(() => updateTranslationSettings({
        baseUrl: 'https://api.openai.example/v1',
        defaultModel: 'gpt-missing',
        models: ['gpt-5.5'],
        provider: 'openai',
        targetLang: 'ZH',
      }), /Default translation model must be in the model list/);

      upsertAppSettingJson('translation_settings', {
        deeplxBaseUrl: '',
        model: 'gpt-legacy',
        openAiBaseUrl: '',
        provider: 'none',
        targetLang: 'ZH',
      });

      assert.deepEqual(getTranslationSettingsStatus(), {
        apiKeyConfigured: false,
        apiKeyMasked: '',
        baseUrl: '',
        defaultModel: 'gpt-legacy',
        deeplxApiKeyConfigured: false,
        deeplxApiKeyMasked: '',
        deeplxBaseUrl: '',
        geminiApiKeyConfigured: false,
        geminiApiKeyMasked: '',
        geminiBaseUrl: '',
        geminiDefaultModel: '',
        geminiModels: [],
        models: ['gpt-legacy'],
        openAiApiKeyConfigured: false,
        openAiApiKeyMasked: '',
        openAiBaseUrl: '',
        openAiDefaultModel: 'gpt-legacy',
        openAiModels: ['gpt-legacy'],
        provider: 'none',
        targetLang: 'ZH',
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
        enabledPluginIds: ['local-epub', 'local-metadata'],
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
