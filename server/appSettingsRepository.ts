import {database} from './database.js';
import {getDefaultPluginSettings, normalizePluginSettings} from './pluginRegistry.js';
import type {
  PluginSettingsRecord,
  ReaderCacheSettingsRecord,
  ReaderSelectionMenuActionId,
  ReaderSelectionMenuSettingsRecord,
} from './types.js';

const readerCacheSettingsDefaults: ReaderCacheSettingsRecord = {
  imageCacheLimitMb: 50,
  textCacheLimitMb: 20,
  preloadAheadChapterCount: 10,
  preloadBehindChapterCount: 5,
  imageWarmAheadChapterCount: 4,
  imageKeepBehindChapterCount: 2,
};

const readerSelectionMenuActionIds = ['copy', 'search', 'chatgpt', 'share', 'translate'] as const satisfies readonly ReaderSelectionMenuActionId[];

const readerSelectionMenuSettingsDefaults: ReaderSelectionMenuSettingsRecord = {
  actions: readerSelectionMenuActionIds.map((id) => ({
    enabled: true,
    id,
  })),
  chatGptPrompt: 'Translate to ZH',
};

const pluginSettingsDefaults = getDefaultPluginSettings();

const getAppSettingStatement = database.prepare(`
  SELECT value_json
  FROM app_settings
  WHERE key = ?
`);

const upsertAppSettingStatement = database.prepare(`
  INSERT INTO app_settings (key, value_json, updated_at)
  VALUES (@key, @valueJson, @updatedAt)
  ON CONFLICT(key) DO UPDATE SET
    value_json = excluded.value_json,
    updated_at = excluded.updated_at
`);

export function getReaderCacheSettings() {
  const row = getAppSettingStatement.get('reader_cache_settings') as {value_json: string} | undefined;

  if (!row) {
    return readerCacheSettingsDefaults;
  }

  try {
    const parsedValue = JSON.parse(row.value_json) as Partial<Record<keyof ReaderCacheSettingsRecord, unknown>>;

    return {
      imageCacheLimitMb: normalizeReaderCacheSetting(parsedValue.imageCacheLimitMb, readerCacheSettingsDefaults.imageCacheLimitMb),
      textCacheLimitMb: normalizeReaderCacheSetting(parsedValue.textCacheLimitMb, readerCacheSettingsDefaults.textCacheLimitMb),
      preloadAheadChapterCount: normalizeReaderCacheSetting(
        parsedValue.preloadAheadChapterCount,
        readerCacheSettingsDefaults.preloadAheadChapterCount,
      ),
      preloadBehindChapterCount: normalizeReaderCacheSetting(
        parsedValue.preloadBehindChapterCount,
        readerCacheSettingsDefaults.preloadBehindChapterCount,
      ),
      imageWarmAheadChapterCount: normalizeReaderCacheSetting(
        parsedValue.imageWarmAheadChapterCount,
        readerCacheSettingsDefaults.imageWarmAheadChapterCount,
      ),
      imageKeepBehindChapterCount: normalizeReaderCacheSetting(
        parsedValue.imageKeepBehindChapterCount,
        readerCacheSettingsDefaults.imageKeepBehindChapterCount,
      ),
    };
  } catch {
    return readerCacheSettingsDefaults;
  }
}

export function updateReaderCacheSettings(settings: ReaderCacheSettingsRecord) {
  const normalizedSettings = {
    imageCacheLimitMb: normalizeReaderCacheSetting(settings.imageCacheLimitMb, readerCacheSettingsDefaults.imageCacheLimitMb),
    textCacheLimitMb: normalizeReaderCacheSetting(settings.textCacheLimitMb, readerCacheSettingsDefaults.textCacheLimitMb),
    preloadAheadChapterCount: normalizeReaderCacheSetting(
      settings.preloadAheadChapterCount,
      readerCacheSettingsDefaults.preloadAheadChapterCount,
    ),
    preloadBehindChapterCount: normalizeReaderCacheSetting(
      settings.preloadBehindChapterCount,
      readerCacheSettingsDefaults.preloadBehindChapterCount,
    ),
    imageWarmAheadChapterCount: normalizeReaderCacheSetting(
      settings.imageWarmAheadChapterCount,
      readerCacheSettingsDefaults.imageWarmAheadChapterCount,
    ),
    imageKeepBehindChapterCount: normalizeReaderCacheSetting(
      settings.imageKeepBehindChapterCount,
      readerCacheSettingsDefaults.imageKeepBehindChapterCount,
    ),
  };

  upsertAppSettingStatement.run({
    key: 'reader_cache_settings',
    updatedAt: new Date().toISOString(),
    valueJson: JSON.stringify(normalizedSettings),
  });

  return normalizedSettings;
}

export function getReaderSelectionMenuSettings() {
  const row = getAppSettingStatement.get('reader_selection_menu_settings') as {value_json: string} | undefined;

  if (!row) {
    return readerSelectionMenuSettingsDefaults;
  }

  try {
    const parsedValue = JSON.parse(row.value_json) as Partial<Record<keyof ReaderSelectionMenuSettingsRecord, unknown>>;

    return {
      actions: normalizeReaderSelectionMenuActions(
        parsedValue.actions,
        readerSelectionMenuSettingsDefaults.actions,
      ),
      chatGptPrompt: normalizeReaderSelectionMenuPrompt(
        parsedValue.chatGptPrompt,
        readerSelectionMenuSettingsDefaults.chatGptPrompt,
      ),
    };
  } catch {
    return readerSelectionMenuSettingsDefaults;
  }
}

export function updateReaderSelectionMenuSettings(settings: ReaderSelectionMenuSettingsRecord) {
  const normalizedSettings = {
    actions: normalizeReaderSelectionMenuActions(
      settings.actions,
      readerSelectionMenuSettingsDefaults.actions,
    ),
    chatGptPrompt: normalizeReaderSelectionMenuPrompt(
      settings.chatGptPrompt,
      readerSelectionMenuSettingsDefaults.chatGptPrompt,
    ),
  };

  upsertAppSettingStatement.run({
    key: 'reader_selection_menu_settings',
    updatedAt: new Date().toISOString(),
    valueJson: JSON.stringify(normalizedSettings),
  });

  return normalizedSettings;
}

export function getPluginSettings() {
  const row = getAppSettingStatement.get('plugin_settings') as {value_json: string} | undefined;

  if (!row) {
    return pluginSettingsDefaults;
  }

  try {
    const parsedValue = JSON.parse(row.value_json) as Partial<Record<keyof PluginSettingsRecord, unknown>>;

    return normalizePluginSettings({
      enabledPluginIds: Array.isArray(parsedValue.enabledPluginIds)
        ? parsedValue.enabledPluginIds.filter((pluginId): pluginId is string => typeof pluginId === 'string')
        : pluginSettingsDefaults.enabledPluginIds,
    });
  } catch {
    return pluginSettingsDefaults;
  }
}

export function updatePluginSettings(settings: PluginSettingsRecord) {
  const normalizedSettings = normalizePluginSettings(settings);

  upsertAppSettingStatement.run({
    key: 'plugin_settings',
    updatedAt: new Date().toISOString(),
    valueJson: JSON.stringify(normalizedSettings),
  });

  return normalizedSettings;
}

function normalizeReaderCacheSetting(value: unknown, fallback: number) {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -1) {
    return fallback;
  }

  return value;
}

function normalizeReaderSelectionMenuPrompt(value: unknown, fallback: string) {
  return typeof value === 'string' ? value : fallback;
}

function normalizeReaderSelectionMenuActions(value: unknown, fallback: ReaderSelectionMenuSettingsRecord['actions']) {
  if (!Array.isArray(value)) {
    return fallback;
  }

  const seenActionIds = new Set<ReaderSelectionMenuActionId>();
  const normalizedActions: ReaderSelectionMenuSettingsRecord['actions'] = [];

  for (const action of value) {
    if (!isReaderSelectionMenuActionRecord(action) || seenActionIds.has(action.id)) {
      continue;
    }

    seenActionIds.add(action.id);
    normalizedActions.push({
      enabled: action.enabled,
      id: action.id,
    });
  }

  for (const id of readerSelectionMenuActionIds) {
    if (!seenActionIds.has(id)) {
      normalizedActions.push({
        enabled: fallback.find((action) => action.id === id)?.enabled ?? true,
        id,
      });
    }
  }

  if (normalizedActions.every((action) => !action.enabled)) {
    return fallback;
  }

  return normalizedActions;
}

function isReaderSelectionMenuActionRecord(value: unknown): value is {enabled: boolean; id: ReaderSelectionMenuActionId} {
  return (
    typeof value === 'object' &&
    value !== null &&
    'enabled' in value &&
    typeof value.enabled === 'boolean' &&
    'id' in value &&
    isReaderSelectionMenuActionId(value.id)
  );
}

function isReaderSelectionMenuActionId(value: unknown): value is ReaderSelectionMenuActionId {
  return typeof value === 'string' && readerSelectionMenuActionIds.includes(value as ReaderSelectionMenuActionId);
}
