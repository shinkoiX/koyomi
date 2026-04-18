import {database} from './database.js';
import type {ReaderCacheSettingsRecord} from './types.js';

const readerCacheSettingsDefaults: ReaderCacheSettingsRecord = {
  imageCacheLimitMb: 50,
  textCacheLimitMb: 20,
  preloadAheadChapterCount: 10,
  preloadBehindChapterCount: 5,
  imageWarmAheadChapterCount: 4,
  imageKeepBehindChapterCount: 2,
};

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

function normalizeReaderCacheSetting(value: unknown, fallback: number) {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -1) {
    return fallback;
  }

  return value;
}
