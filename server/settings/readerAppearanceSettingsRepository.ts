import {createLogger} from '../logger.js';
import type {
  ReaderAppearanceSettingsRecord,
  ReaderBackgroundTheme,
  ReaderColorTheme,
  ReaderFontFamily,
  ReaderHorizontalScrollMarginsRecord,
  ReaderPageTurnMarginsRecord,
  ReaderReadingDirection,
  ReaderReadingMode,
  ReaderVerticalScrollMarginsRecord,
} from '../types.js';
import {getAppSettingJson, upsertAppSettingJson} from './appSettingsStore.js';

const readerAppearanceSettingsKey = 'reader_appearance_settings';
const readerAppearanceSettingsByShelfIdKey = 'reader_appearance_settings_by_shelf_id';
const readerAppearanceSettingsLogger = createLogger({component: 'readerAppearanceSettingsRepository'});
const horizontalMarginDefault = 1.5;
const verticalMarginDefault = 4;

const readerAppearanceSettingsDefaults: ReaderAppearanceSettingsRecord = {
  backgroundColor: 'light',
  contentWidth: 42,
  fontFamily: 'serif',
  fontSize: 18,
  doubleClickFullscreenMode: true,
  horizontalPageTurnMargins: {
    bottom: verticalMarginDefault,
    horizontalLocked: true,
    left: horizontalMarginDefault,
    right: horizontalMarginDefault,
    top: verticalMarginDefault,
    verticalLocked: true,
  },
  horizontalScrollMargins: {
    left: horizontalMarginDefault,
    locked: true,
    right: horizontalMarginDefault,
  },
  letterSpacing: 0,
  lineHeight: 1.75,
  paragraphSpacing: 2,
  readingDirection: 'horizontal',
  readingMode: 'scroll',
  textColor: 'primary',
  verticalPageTurnMargins: {
    bottom: verticalMarginDefault,
    horizontalLocked: true,
    left: horizontalMarginDefault,
    right: horizontalMarginDefault,
    top: verticalMarginDefault,
    verticalLocked: true,
  },
  verticalScrollMargins: {
    bottom: verticalMarginDefault,
    locked: true,
    top: verticalMarginDefault,
  },
};

export function getReaderAppearanceSettings() {
  const parsedValue = getAppSettingJson<Partial<Record<keyof ReaderAppearanceSettingsRecord, unknown>>>(
    readerAppearanceSettingsKey,
  );

  return parsedValue ? normalizeReaderAppearanceSettings(parsedValue) : readerAppearanceSettingsDefaults;
}

export function updateReaderAppearanceSettings(settings: ReaderAppearanceSettingsRecord) {
  const normalizedSettings = normalizeReaderAppearanceSettings(settings);

  upsertAppSettingJson(readerAppearanceSettingsKey, normalizedSettings);

  readerAppearanceSettingsLogger.info(normalizedSettings, 'Updated reader appearance settings');

  return normalizedSettings;
}

export function getShelfReaderAppearanceSettings(shelfId: string) {
  const settingsByShelfId = getShelfReaderAppearanceSettingsByShelfId();
  const shelfSettings = settingsByShelfId[shelfId];

  return shelfSettings ? normalizeReaderAppearanceSettings(shelfSettings) : null;
}

export function updateShelfReaderAppearanceSettings(
  shelfId: string,
  settings: ReaderAppearanceSettingsRecord,
) {
  const normalizedSettings = normalizeReaderAppearanceSettings(settings);
  const settingsByShelfId = getShelfReaderAppearanceSettingsByShelfId();

  upsertAppSettingJson(readerAppearanceSettingsByShelfIdKey, {
    ...settingsByShelfId,
    [shelfId]: normalizedSettings,
  });

  readerAppearanceSettingsLogger.info({settings: normalizedSettings, shelfId}, 'Updated shelf reader appearance settings');

  return normalizedSettings;
}

export function deleteShelfReaderAppearanceSettings(shelfId: string) {
  const settingsByShelfId = getShelfReaderAppearanceSettingsByShelfId();

  if (!(shelfId in settingsByShelfId)) {
    return;
  }

  delete settingsByShelfId[shelfId];
  upsertAppSettingJson(readerAppearanceSettingsByShelfIdKey, settingsByShelfId);

  readerAppearanceSettingsLogger.info({shelfId}, 'Deleted shelf reader appearance settings');
}

function getShelfReaderAppearanceSettingsByShelfId() {
  const parsedValue = getAppSettingJson<Record<string, Partial<Record<keyof ReaderAppearanceSettingsRecord, unknown>>>>(
    readerAppearanceSettingsByShelfIdKey,
  );

  if (!isRecord(parsedValue)) {
    return {};
  }

  const settingsByShelfId: Record<string, ReaderAppearanceSettingsRecord> = {};

  for (const [shelfId, settings] of Object.entries(parsedValue)) {
    if (isRecord(settings)) {
      settingsByShelfId[shelfId] = normalizeReaderAppearanceSettings(settings);
    }
  }

  return settingsByShelfId;
}

function normalizeReaderAppearanceSettings(
  settings: Partial<Record<keyof ReaderAppearanceSettingsRecord, unknown>>,
): ReaderAppearanceSettingsRecord {
  return normalizeSupportedReaderAppearanceMode({
    backgroundColor: normalizeReaderBackgroundTheme(settings.backgroundColor),
    contentWidth: normalizeNumberSetting(settings.contentWidth, readerAppearanceSettingsDefaults.contentWidth, 30, 56),
    fontFamily: normalizeReaderFontFamily(settings.fontFamily),
    fontSize: normalizeNumberSetting(settings.fontSize, readerAppearanceSettingsDefaults.fontSize, 12, 28),
    doubleClickFullscreenMode: typeof settings.doubleClickFullscreenMode === 'boolean'
      ? settings.doubleClickFullscreenMode
      : readerAppearanceSettingsDefaults.doubleClickFullscreenMode,
    horizontalPageTurnMargins: normalizeReaderPageTurnMargins(
      settings.horizontalPageTurnMargins,
      readerAppearanceSettingsDefaults.horizontalPageTurnMargins,
    ),
    horizontalScrollMargins: normalizeReaderHorizontalScrollMargins(
      settings.horizontalScrollMargins,
      readerAppearanceSettingsDefaults.horizontalScrollMargins,
    ),
    letterSpacing: normalizeNumberSetting(settings.letterSpacing, readerAppearanceSettingsDefaults.letterSpacing, 0, 0.12),
    lineHeight: normalizeNumberSetting(settings.lineHeight, readerAppearanceSettingsDefaults.lineHeight, 1.3, 2.2),
    paragraphSpacing: normalizeNumberSetting(settings.paragraphSpacing, readerAppearanceSettingsDefaults.paragraphSpacing, 0.75, 4),
    readingDirection: normalizeReaderReadingDirection(settings.readingDirection),
    readingMode: normalizeReaderReadingMode(settings.readingMode),
    textColor: normalizeReaderColorTheme(settings.textColor),
    verticalPageTurnMargins: normalizeReaderPageTurnMargins(
      settings.verticalPageTurnMargins,
      readerAppearanceSettingsDefaults.verticalPageTurnMargins,
    ),
    verticalScrollMargins: normalizeReaderVerticalScrollMargins(
      settings.verticalScrollMargins,
      readerAppearanceSettingsDefaults.verticalScrollMargins,
    ),
  });
}

function normalizeSupportedReaderAppearanceMode(
  settings: ReaderAppearanceSettingsRecord,
): ReaderAppearanceSettingsRecord {
  return settings;
}

function normalizeNumberSetting(value: unknown, fallback: number, min: number, max: number) {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max ? value : fallback;
}

function normalizeReaderHorizontalScrollMargins(
  value: unknown,
  fallback: ReaderHorizontalScrollMarginsRecord,
): ReaderHorizontalScrollMarginsRecord {
  const margins = isRecord(value) ? value : {};

  return {
    left: normalizeNumberSetting(margins.left, fallback.left, 0, 8),
    locked: typeof margins.locked === 'boolean' ? margins.locked : fallback.locked,
    right: normalizeNumberSetting(margins.right, fallback.right, 0, 8),
  };
}

function normalizeReaderVerticalScrollMargins(
  value: unknown,
  fallback: ReaderVerticalScrollMarginsRecord,
): ReaderVerticalScrollMarginsRecord {
  const margins = isRecord(value) ? value : {};

  return {
    bottom: normalizeNumberSetting(margins.bottom, fallback.bottom, 0, 10),
    locked: typeof margins.locked === 'boolean' ? margins.locked : fallback.locked,
    top: normalizeNumberSetting(margins.top, fallback.top, 0, 10),
  };
}

function normalizeReaderPageTurnMargins(
  value: unknown,
  fallback: ReaderPageTurnMarginsRecord,
): ReaderPageTurnMarginsRecord {
  const margins = isRecord(value) ? value : {};

  return {
    bottom: normalizeNumberSetting(margins.bottom, fallback.bottom, 0, 10),
    horizontalLocked: typeof margins.horizontalLocked === 'boolean'
      ? margins.horizontalLocked
      : fallback.horizontalLocked,
    left: normalizeNumberSetting(margins.left, fallback.left, 0, 8),
    right: normalizeNumberSetting(margins.right, fallback.right, 0, 8),
    top: normalizeNumberSetting(margins.top, fallback.top, 0, 10),
    verticalLocked: typeof margins.verticalLocked === 'boolean'
      ? margins.verticalLocked
      : fallback.verticalLocked,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function normalizeReaderFontFamily(value: unknown): ReaderFontFamily {
  return value === 'sans' || value === 'mono' || value === 'serif' ? value : readerAppearanceSettingsDefaults.fontFamily;
}

function normalizeReaderColorTheme(value: unknown): ReaderColorTheme {
  return value === 'secondary' || value === 'tertiary' || value === 'white' || value === 'primary'
    ? value
    : readerAppearanceSettingsDefaults.textColor;
}

function normalizeReaderBackgroundTheme(value: unknown): ReaderBackgroundTheme {
  return value === 'warm' || value === 'dark' || value === 'light'
    ? value
    : readerAppearanceSettingsDefaults.backgroundColor;
}

function normalizeReaderReadingDirection(value: unknown): ReaderReadingDirection {
  return value === 'horizontal' || value === 'vertical'
    ? value
    : readerAppearanceSettingsDefaults.readingDirection;
}

function normalizeReaderReadingMode(value: unknown): ReaderReadingMode {
  return value === 'scroll' || value === 'pageTurn'
    ? value
    : readerAppearanceSettingsDefaults.readingMode;
}
