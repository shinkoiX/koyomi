import {createLogger} from '../logger.js';
import type {
  ReaderAppearanceSettingsRecord,
  ReaderBackgroundTheme,
  ReaderColorTheme,
  ReaderFontFamily,
  ReaderReadingDirection,
  ReaderReadingMode,
} from '../types.js';
import {getAppSettingJson, upsertAppSettingJson} from './appSettingsStore.js';

const readerAppearanceSettingsKey = 'reader_appearance_settings';
const readerAppearanceSettingsLogger = createLogger({component: 'readerAppearanceSettingsRepository'});

const readerAppearanceSettingsDefaults: ReaderAppearanceSettingsRecord = {
  backgroundColor: 'light',
  contentWidth: 42,
  fontFamily: 'serif',
  fontSize: 18,
  horizontalMarginLeft: 1.5,
  horizontalMarginRight: 1.5,
  horizontalMarginsLocked: true,
  letterSpacing: 0,
  lineHeight: 1.75,
  paragraphSpacing: 2,
  readingDirection: 'horizontal',
  readingMode: 'scroll',
  textColor: 'primary',
  verticalMarginBottom: 4,
  verticalMarginsLocked: true,
  verticalMarginTop: 4,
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

function normalizeReaderAppearanceSettings(
  settings: Partial<Record<keyof ReaderAppearanceSettingsRecord, unknown>>,
): ReaderAppearanceSettingsRecord {
  return normalizeSupportedReaderAppearanceMode({
    backgroundColor: normalizeReaderBackgroundTheme(settings.backgroundColor),
    contentWidth: normalizeNumberSetting(settings.contentWidth, readerAppearanceSettingsDefaults.contentWidth, 30, 56),
    fontFamily: normalizeReaderFontFamily(settings.fontFamily),
    fontSize: normalizeNumberSetting(settings.fontSize, readerAppearanceSettingsDefaults.fontSize, 12, 28),
    horizontalMarginLeft: normalizeNumberSetting(settings.horizontalMarginLeft, readerAppearanceSettingsDefaults.horizontalMarginLeft, 0, 8),
    horizontalMarginRight: normalizeNumberSetting(settings.horizontalMarginRight, readerAppearanceSettingsDefaults.horizontalMarginRight, 0, 8),
    horizontalMarginsLocked: typeof settings.horizontalMarginsLocked === 'boolean'
      ? settings.horizontalMarginsLocked
      : readerAppearanceSettingsDefaults.horizontalMarginsLocked,
    letterSpacing: normalizeNumberSetting(settings.letterSpacing, readerAppearanceSettingsDefaults.letterSpacing, 0, 0.12),
    lineHeight: normalizeNumberSetting(settings.lineHeight, readerAppearanceSettingsDefaults.lineHeight, 1.3, 2.2),
    paragraphSpacing: normalizeNumberSetting(settings.paragraphSpacing, readerAppearanceSettingsDefaults.paragraphSpacing, 0.75, 4),
    readingDirection: normalizeReaderReadingDirection(settings.readingDirection),
    readingMode: normalizeReaderReadingMode(settings.readingMode),
    textColor: normalizeReaderColorTheme(settings.textColor),
    verticalMarginBottom: normalizeNumberSetting(settings.verticalMarginBottom, readerAppearanceSettingsDefaults.verticalMarginBottom, 0, 10),
    verticalMarginsLocked: typeof settings.verticalMarginsLocked === 'boolean'
      ? settings.verticalMarginsLocked
      : readerAppearanceSettingsDefaults.verticalMarginsLocked,
    verticalMarginTop: normalizeNumberSetting(settings.verticalMarginTop, readerAppearanceSettingsDefaults.verticalMarginTop, 0, 10),
  });
}

function normalizeSupportedReaderAppearanceMode(
  settings: ReaderAppearanceSettingsRecord,
): ReaderAppearanceSettingsRecord {
  if (settings.readingDirection === 'vertical' && settings.readingMode === 'pageTurn') {
    return {
      ...settings,
      readingMode: 'scroll',
    };
  }

  return settings;
}

function normalizeNumberSetting(value: unknown, fallback: number, min: number, max: number) {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max ? value : fallback;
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
