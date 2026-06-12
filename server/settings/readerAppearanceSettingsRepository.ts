import {createLogger} from '../logger.js';
import type {
  ReaderAppearanceSettingsRecord,
  ReaderBackgroundTheme,
  ReaderColorTheme,
  ReaderFontFamily,
  ReaderReadingStyle,
} from '../types.js';
import {getAppSettingJson, upsertAppSettingJson} from './appSettingsStore.js';

const readerAppearanceSettingsKey = 'reader_appearance_settings';
const readerAppearanceSettingsLogger = createLogger({component: 'readerAppearanceSettingsRepository'});

const readerAppearanceSettingsDefaults: ReaderAppearanceSettingsRecord = {
  backgroundColor: 'light',
  contentWidth: 42,
  fontFamily: 'serif',
  fontSize: 18,
  letterSpacing: 0,
  lineHeight: 1.75,
  paragraphSpacing: 2,
  readingStyle: 'scroll',
  textColor: 'primary',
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
  return {
    backgroundColor: normalizeReaderBackgroundTheme(settings.backgroundColor),
    contentWidth: normalizeNumberSetting(settings.contentWidth, readerAppearanceSettingsDefaults.contentWidth, 30, 56),
    fontFamily: normalizeReaderFontFamily(settings.fontFamily),
    fontSize: normalizeNumberSetting(settings.fontSize, readerAppearanceSettingsDefaults.fontSize, 12, 28),
    letterSpacing: normalizeNumberSetting(settings.letterSpacing, readerAppearanceSettingsDefaults.letterSpacing, 0, 0.12),
    lineHeight: normalizeNumberSetting(settings.lineHeight, readerAppearanceSettingsDefaults.lineHeight, 1.3, 2.2),
    paragraphSpacing: normalizeNumberSetting(settings.paragraphSpacing, readerAppearanceSettingsDefaults.paragraphSpacing, 0.75, 4),
    readingStyle: normalizeReaderReadingStyle(settings.readingStyle),
    textColor: normalizeReaderColorTheme(settings.textColor),
  };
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

function normalizeReaderReadingStyle(value: unknown): ReaderReadingStyle {
  return value === 'horizontal' || value === 'vertical' || value === 'scroll' || value === 'pageTurn'
    ? value
    : readerAppearanceSettingsDefaults.readingStyle;
}
