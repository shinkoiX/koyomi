export type ReaderFontFamily = 'serif' | 'sans' | 'mono';
export type ReaderColorTheme = 'primary' | 'secondary' | 'tertiary' | 'white';
export type ReaderBackgroundTheme = 'light' | 'warm' | 'dark';
export type ReaderReadingStyle = 'horizontal' | 'vertical' | 'scroll' | 'pageTurn';

export interface ReaderAppearanceSettings {
  backgroundColor: ReaderBackgroundTheme;
  contentWidth: number;
  fontFamily: ReaderFontFamily;
  fontSize: number;
  letterSpacing: number;
  lineHeight: number;
  paragraphSpacing: number;
  readingStyle: ReaderReadingStyle;
  textColor: ReaderColorTheme;
}

export type ReaderAppearanceSettingKey = keyof ReaderAppearanceSettings;
export type ReaderAppearanceOverrides = Partial<ReaderAppearanceSettings>;

export const readerFontFamilies = ['serif', 'sans', 'mono'] as const satisfies readonly ReaderFontFamily[];
export const readerColorThemes = ['primary', 'secondary', 'tertiary', 'white'] as const satisfies readonly ReaderColorTheme[];
export const readerBackgroundThemes = ['light', 'warm', 'dark'] as const satisfies readonly ReaderBackgroundTheme[];
export const readerReadingStyles = ['horizontal', 'vertical', 'scroll', 'pageTurn'] as const satisfies readonly ReaderReadingStyle[];

export const readerAppearanceSettingsDefaults: ReaderAppearanceSettings = {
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

export const readerAppearanceRanges = {
  contentWidth: {min: 30, max: 56, step: 2},
  fontSize: {min: 12, max: 28, step: 1},
  letterSpacing: {min: 0, max: 0.12, step: 0.01},
  lineHeight: {min: 1.3, max: 2.2, step: 0.05},
  paragraphSpacing: {min: 0.75, max: 4, step: 0.25},
} as const;

export function mergeReaderAppearanceSettings(
  defaults: ReaderAppearanceSettings,
  overrides: ReaderAppearanceOverrides,
): ReaderAppearanceSettings {
  return {
    ...defaults,
    ...overrides,
  };
}

export function normalizeReaderAppearanceSettings(value: ReaderAppearanceOverrides): ReaderAppearanceSettings {
  return {
    backgroundColor: readerBackgroundThemes.includes(value.backgroundColor as ReaderBackgroundTheme)
      ? value.backgroundColor as ReaderBackgroundTheme
      : readerAppearanceSettingsDefaults.backgroundColor,
    contentWidth: normalizeNumberSetting(value.contentWidth, readerAppearanceSettingsDefaults.contentWidth, readerAppearanceRanges.contentWidth.min, readerAppearanceRanges.contentWidth.max),
    fontFamily: readerFontFamilies.includes(value.fontFamily as ReaderFontFamily)
      ? value.fontFamily as ReaderFontFamily
      : readerAppearanceSettingsDefaults.fontFamily,
    fontSize: normalizeNumberSetting(value.fontSize, readerAppearanceSettingsDefaults.fontSize, readerAppearanceRanges.fontSize.min, readerAppearanceRanges.fontSize.max),
    letterSpacing: normalizeNumberSetting(value.letterSpacing, readerAppearanceSettingsDefaults.letterSpacing, readerAppearanceRanges.letterSpacing.min, readerAppearanceRanges.letterSpacing.max),
    lineHeight: normalizeNumberSetting(value.lineHeight, readerAppearanceSettingsDefaults.lineHeight, readerAppearanceRanges.lineHeight.min, readerAppearanceRanges.lineHeight.max),
    paragraphSpacing: normalizeNumberSetting(value.paragraphSpacing, readerAppearanceSettingsDefaults.paragraphSpacing, readerAppearanceRanges.paragraphSpacing.min, readerAppearanceRanges.paragraphSpacing.max),
    readingStyle: readerReadingStyles.includes(value.readingStyle as ReaderReadingStyle)
      ? value.readingStyle as ReaderReadingStyle
      : readerAppearanceSettingsDefaults.readingStyle,
    textColor: readerColorThemes.includes(value.textColor as ReaderColorTheme)
      ? value.textColor as ReaderColorTheme
      : readerAppearanceSettingsDefaults.textColor,
  };
}

export function isReaderAppearanceSettingKey(value: string): value is ReaderAppearanceSettingKey {
  return value in readerAppearanceSettingsDefaults;
}

export function getTextColorForBackground(backgroundColor: ReaderBackgroundTheme): ReaderColorTheme {
  return backgroundColor === 'dark' ? 'white' : 'primary';
}

function normalizeNumberSetting(value: unknown, fallback: number, min: number, max: number) {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max ? value : fallback;
}
