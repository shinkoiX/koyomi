export type ReaderFontFamily = 'serif' | 'sans' | 'mono';
export type ReaderColorTheme = 'primary' | 'secondary' | 'tertiary' | 'white';
export type ReaderBackgroundTheme = 'light' | 'warm' | 'dark';
export type ReaderReadingDirection = 'horizontal' | 'vertical';
export type ReaderReadingMode = 'scroll' | 'pageTurn';

export interface ReaderAppearanceSettings {
  backgroundColor: ReaderBackgroundTheme;
  contentWidth: number;
  fontFamily: ReaderFontFamily;
  fontSize: number;
  horizontalMarginLeft: number;
  horizontalMarginRight: number;
  horizontalMarginsLocked: boolean;
  letterSpacing: number;
  lineHeight: number;
  paragraphSpacing: number;
  readingDirection: ReaderReadingDirection;
  readingMode: ReaderReadingMode;
  textColor: ReaderColorTheme;
  verticalMarginBottom: number;
  verticalMarginsLocked: boolean;
  verticalMarginTop: number;
}

export type ReaderAppearanceSettingKey = keyof ReaderAppearanceSettings;
export type ReaderAppearanceOverrides = Partial<ReaderAppearanceSettings>;

export const readerFontFamilies = ['serif', 'sans', 'mono'] as const satisfies readonly ReaderFontFamily[];
export const readerColorThemes = ['primary', 'secondary', 'tertiary', 'white'] as const satisfies readonly ReaderColorTheme[];
export const readerBackgroundThemes = ['light', 'warm', 'dark'] as const satisfies readonly ReaderBackgroundTheme[];
export const readerReadingDirections = ['horizontal', 'vertical'] as const satisfies readonly ReaderReadingDirection[];
export const readerReadingModes = ['scroll', 'pageTurn'] as const satisfies readonly ReaderReadingMode[];

export const readerAppearanceSettingsDefaults: ReaderAppearanceSettings = {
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

export const readerAppearanceRanges = {
  contentWidth: {min: 30, max: 56, step: 2},
  fontSize: {min: 12, max: 28, step: 1},
  horizontalMargin: {min: 0, max: 8, step: 0.25},
  letterSpacing: {min: 0, max: 0.12, step: 0.01},
  lineHeight: {min: 1.3, max: 2.2, step: 0.05},
  paragraphSpacing: {min: 0.75, max: 4, step: 0.25},
  verticalMargin: {min: 0, max: 10, step: 0.25},
} as const;

export function mergeReaderAppearanceSettings(
  defaults: ReaderAppearanceSettings,
  overrides: ReaderAppearanceOverrides,
): ReaderAppearanceSettings {
  return normalizeSupportedReaderAppearanceMode({
    ...defaults,
    ...overrides,
  });
}

export function normalizeReaderAppearanceSettings(value: ReaderAppearanceOverrides): ReaderAppearanceSettings {
  return normalizeSupportedReaderAppearanceMode({
    backgroundColor: readerBackgroundThemes.includes(value.backgroundColor as ReaderBackgroundTheme)
      ? value.backgroundColor as ReaderBackgroundTheme
      : readerAppearanceSettingsDefaults.backgroundColor,
    contentWidth: normalizeNumberSetting(value.contentWidth, readerAppearanceSettingsDefaults.contentWidth, readerAppearanceRanges.contentWidth.min, readerAppearanceRanges.contentWidth.max),
    fontFamily: readerFontFamilies.includes(value.fontFamily as ReaderFontFamily)
      ? value.fontFamily as ReaderFontFamily
      : readerAppearanceSettingsDefaults.fontFamily,
    fontSize: normalizeNumberSetting(value.fontSize, readerAppearanceSettingsDefaults.fontSize, readerAppearanceRanges.fontSize.min, readerAppearanceRanges.fontSize.max),
    horizontalMarginLeft: normalizeNumberSetting(value.horizontalMarginLeft, readerAppearanceSettingsDefaults.horizontalMarginLeft, readerAppearanceRanges.horizontalMargin.min, readerAppearanceRanges.horizontalMargin.max),
    horizontalMarginRight: normalizeNumberSetting(value.horizontalMarginRight, readerAppearanceSettingsDefaults.horizontalMarginRight, readerAppearanceRanges.horizontalMargin.min, readerAppearanceRanges.horizontalMargin.max),
    horizontalMarginsLocked: typeof value.horizontalMarginsLocked === 'boolean'
      ? value.horizontalMarginsLocked
      : readerAppearanceSettingsDefaults.horizontalMarginsLocked,
    letterSpacing: normalizeNumberSetting(value.letterSpacing, readerAppearanceSettingsDefaults.letterSpacing, readerAppearanceRanges.letterSpacing.min, readerAppearanceRanges.letterSpacing.max),
    lineHeight: normalizeNumberSetting(value.lineHeight, readerAppearanceSettingsDefaults.lineHeight, readerAppearanceRanges.lineHeight.min, readerAppearanceRanges.lineHeight.max),
    paragraphSpacing: normalizeNumberSetting(value.paragraphSpacing, readerAppearanceSettingsDefaults.paragraphSpacing, readerAppearanceRanges.paragraphSpacing.min, readerAppearanceRanges.paragraphSpacing.max),
    readingDirection: readerReadingDirections.includes(value.readingDirection as ReaderReadingDirection)
      ? value.readingDirection as ReaderReadingDirection
      : readerAppearanceSettingsDefaults.readingDirection,
    readingMode: readerReadingModes.includes(value.readingMode as ReaderReadingMode)
      ? value.readingMode as ReaderReadingMode
      : readerAppearanceSettingsDefaults.readingMode,
    textColor: readerColorThemes.includes(value.textColor as ReaderColorTheme)
      ? value.textColor as ReaderColorTheme
      : readerAppearanceSettingsDefaults.textColor,
    verticalMarginBottom: normalizeNumberSetting(value.verticalMarginBottom, readerAppearanceSettingsDefaults.verticalMarginBottom, readerAppearanceRanges.verticalMargin.min, readerAppearanceRanges.verticalMargin.max),
    verticalMarginsLocked: typeof value.verticalMarginsLocked === 'boolean'
      ? value.verticalMarginsLocked
      : readerAppearanceSettingsDefaults.verticalMarginsLocked,
    verticalMarginTop: normalizeNumberSetting(value.verticalMarginTop, readerAppearanceSettingsDefaults.verticalMarginTop, readerAppearanceRanges.verticalMargin.min, readerAppearanceRanges.verticalMargin.max),
  });
}

export function isReaderAppearanceSettingKey(value: string): value is ReaderAppearanceSettingKey {
  return value in readerAppearanceSettingsDefaults;
}

export function getTextColorForBackground(backgroundColor: ReaderBackgroundTheme): ReaderColorTheme {
  return backgroundColor === 'dark' ? 'white' : 'primary';
}

export function normalizeSupportedReaderAppearanceMode(
  settings: ReaderAppearanceSettings,
): ReaderAppearanceSettings {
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
