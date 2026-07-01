import {createLogger} from '../logger.js';
import type {
  MangaReaderAppearanceSettingsRecord,
  MangaReaderBackgroundColor,
  MangaReaderPageLayoutMode,
  MangaReaderPageTurnDirection,
  MangaReaderReadingMode,
} from '../types.js';
import {getAppSettingJson, upsertAppSettingJson} from './appSettingsStore.js';

const mangaReaderAppearanceSettingsKey = 'manga_reader_appearance_settings';
const mangaReaderAppearanceSettingsByShelfIdKey = 'manga_reader_appearance_settings_by_shelf_id';
const mangaReaderAppearanceSettingsLogger = createLogger({component: 'mangaReaderAppearanceSettingsRepository'});

const mangaReaderAppearanceSettingsDefaults: MangaReaderAppearanceSettingsRecord = {
  backgroundColor: 'black',
  doubleClickFullscreenMode: true,
  doublePageIncludesCover: false,
  pageLayoutMode: 'adaptive',
  pageScale: 100,
  pageTurnDirection: 'rightToLeft',
  readingMode: 'pageTurn',
};

export function getMangaReaderAppearanceSettings() {
  const parsedValue = getAppSettingJson<Partial<Record<keyof MangaReaderAppearanceSettingsRecord, unknown>>>(
    mangaReaderAppearanceSettingsKey,
  );

  return parsedValue ? normalizeMangaReaderAppearanceSettings(parsedValue) : mangaReaderAppearanceSettingsDefaults;
}

export function updateMangaReaderAppearanceSettings(settings: MangaReaderAppearanceSettingsRecord) {
  const normalizedSettings = normalizeMangaReaderAppearanceSettings(settings);

  upsertAppSettingJson(mangaReaderAppearanceSettingsKey, normalizedSettings);

  mangaReaderAppearanceSettingsLogger.info(normalizedSettings, 'Updated manga reader appearance settings');

  return normalizedSettings;
}

export function getShelfMangaReaderAppearanceSettings(shelfId: string) {
  const settingsByShelfId = getShelfMangaReaderAppearanceSettingsByShelfId();
  const shelfSettings = settingsByShelfId[shelfId];

  return shelfSettings ? normalizeMangaReaderAppearanceSettings(shelfSettings) : null;
}

export function updateShelfMangaReaderAppearanceSettings(
  shelfId: string,
  settings: MangaReaderAppearanceSettingsRecord,
) {
  const normalizedSettings = normalizeMangaReaderAppearanceSettings(settings);
  const settingsByShelfId = getShelfMangaReaderAppearanceSettingsByShelfId();

  upsertAppSettingJson(mangaReaderAppearanceSettingsByShelfIdKey, {
    ...settingsByShelfId,
    [shelfId]: normalizedSettings,
  });

  mangaReaderAppearanceSettingsLogger.info(
    {settings: normalizedSettings, shelfId},
    'Updated shelf manga reader appearance settings',
  );

  return normalizedSettings;
}

export function deleteShelfMangaReaderAppearanceSettings(shelfId: string) {
  const settingsByShelfId = getShelfMangaReaderAppearanceSettingsByShelfId();

  if (!(shelfId in settingsByShelfId)) {
    return;
  }

  delete settingsByShelfId[shelfId];
  upsertAppSettingJson(mangaReaderAppearanceSettingsByShelfIdKey, settingsByShelfId);

  mangaReaderAppearanceSettingsLogger.info({shelfId}, 'Deleted shelf manga reader appearance settings');
}

function getShelfMangaReaderAppearanceSettingsByShelfId() {
  const parsedValue = getAppSettingJson<Record<string, Partial<Record<keyof MangaReaderAppearanceSettingsRecord, unknown>>>>(
    mangaReaderAppearanceSettingsByShelfIdKey,
  );

  if (!isRecord(parsedValue)) {
    return {};
  }

  const settingsByShelfId: Record<string, MangaReaderAppearanceSettingsRecord> = {};

  for (const [shelfId, settings] of Object.entries(parsedValue)) {
    if (isRecord(settings)) {
      settingsByShelfId[shelfId] = normalizeMangaReaderAppearanceSettings(settings);
    }
  }

  return settingsByShelfId;
}

function normalizeMangaReaderAppearanceSettings(
  settings: Partial<Record<keyof MangaReaderAppearanceSettingsRecord, unknown>>,
): MangaReaderAppearanceSettingsRecord {
  return {
    backgroundColor: normalizeMangaReaderBackgroundColor(settings.backgroundColor),
    doubleClickFullscreenMode: typeof settings.doubleClickFullscreenMode === 'boolean'
      ? settings.doubleClickFullscreenMode
      : mangaReaderAppearanceSettingsDefaults.doubleClickFullscreenMode,
    doublePageIncludesCover: typeof settings.doublePageIncludesCover === 'boolean'
      ? settings.doublePageIncludesCover
      : mangaReaderAppearanceSettingsDefaults.doublePageIncludesCover,
    pageLayoutMode: normalizeMangaReaderPageLayoutMode(settings.pageLayoutMode),
    pageScale: normalizeNumberSetting(settings.pageScale, mangaReaderAppearanceSettingsDefaults.pageScale, 60, 160),
    pageTurnDirection: normalizeMangaReaderPageTurnDirection(settings.pageTurnDirection),
    readingMode: normalizeMangaReaderReadingMode(settings.readingMode),
  };
}

function normalizeNumberSetting(value: unknown, fallback: number, min: number, max: number) {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max ? value : fallback;
}

function normalizeMangaReaderBackgroundColor(value: unknown): MangaReaderBackgroundColor {
  return value === 'gray' || value === 'black' || value === 'white'
    ? value
    : mangaReaderAppearanceSettingsDefaults.backgroundColor;
}

function normalizeMangaReaderPageLayoutMode(value: unknown): MangaReaderPageLayoutMode {
  return value === 'adaptive' || value === 'original' || value === 'single' || value === 'double'
    ? value
    : mangaReaderAppearanceSettingsDefaults.pageLayoutMode;
}

function normalizeMangaReaderPageTurnDirection(value: unknown): MangaReaderPageTurnDirection {
  return value === 'leftToRight' || value === 'rightToLeft'
    ? value
    : mangaReaderAppearanceSettingsDefaults.pageTurnDirection;
}

function normalizeMangaReaderReadingMode(value: unknown): MangaReaderReadingMode {
  return value === 'scroll' || value === 'pageTurn'
    ? value
    : mangaReaderAppearanceSettingsDefaults.readingMode;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
