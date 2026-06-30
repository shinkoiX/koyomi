import {createLogger} from '../logger.js';
import type {ReaderCacheSettingsRecord} from '../types.js';
import {getAppSettingJson, upsertAppSettingJson} from './appSettingsStore.js';

const readerCacheSettingsKey = 'reader_cache_settings';
const readerCacheSettingsLogger = createLogger({component: 'readerCacheSettingsRepository'});

const readerCacheSettingsDefaults: ReaderCacheSettingsRecord = {
  imageCacheLimitMb: 50,
  textCacheLimitMb: 20,
  preloadAheadChapterCount: 10,
  preloadBehindChapterCount: 5,
  imageWarmAheadChapterCount: 4,
  imageKeepBehindChapterCount: 2,
  mangaPreloadAheadPageCount: 6,
  mangaKeepBehindPageCount: 2,
};

export function getReaderCacheSettings() {
  const parsedValue = getAppSettingJson<Partial<Record<keyof ReaderCacheSettingsRecord, unknown>>>(
    readerCacheSettingsKey,
  );

  return parsedValue ? normalizeReaderCacheSettings(parsedValue) : readerCacheSettingsDefaults;
}

export function updateReaderCacheSettings(settings: ReaderCacheSettingsRecord) {
  const normalizedSettings = normalizeReaderCacheSettings(settings);

  upsertAppSettingJson(readerCacheSettingsKey, normalizedSettings);

  readerCacheSettingsLogger.info(normalizedSettings, 'Updated reader cache settings');

  return normalizedSettings;
}

function normalizeReaderCacheSettings(
  settings: Partial<Record<keyof ReaderCacheSettingsRecord, unknown>>,
): ReaderCacheSettingsRecord {
  return {
    imageCacheLimitMb: normalizeReaderCacheSetting(
      settings.imageCacheLimitMb,
      readerCacheSettingsDefaults.imageCacheLimitMb,
    ),
    textCacheLimitMb: normalizeReaderCacheSetting(
      settings.textCacheLimitMb,
      readerCacheSettingsDefaults.textCacheLimitMb,
    ),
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
    mangaPreloadAheadPageCount: normalizeReaderCacheSetting(
      settings.mangaPreloadAheadPageCount,
      readerCacheSettingsDefaults.mangaPreloadAheadPageCount,
    ),
    mangaKeepBehindPageCount: normalizeReaderCacheSetting(
      settings.mangaKeepBehindPageCount,
      readerCacheSettingsDefaults.mangaKeepBehindPageCount,
    ),
  };
}

function normalizeReaderCacheSetting(value: unknown, fallback: number) {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -1) {
    return fallback;
  }

  return value;
}
