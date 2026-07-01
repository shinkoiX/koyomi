export type ReaderFontFamily = 'serif' | 'sans' | 'mono';
export type ReaderColorTheme = 'primary' | 'secondary' | 'tertiary' | 'white';
export type ReaderBackgroundTheme = 'light' | 'warm' | 'dark';
export type ReaderReadingDirection = 'horizontal' | 'vertical';
export type ReaderReadingMode = 'scroll' | 'pageTurn';

export interface ReaderHorizontalScrollMargins {
  left: number;
  right: number;
  locked: boolean;
}

export interface ReaderVerticalScrollMargins {
  bottom: number;
  locked: boolean;
  top: number;
}

export interface ReaderPageTurnMargins {
  bottom: number;
  horizontalLocked: boolean;
  left: number;
  right: number;
  top: number;
  verticalLocked: boolean;
}

export interface ReaderAppearanceSettings {
  backgroundColor: ReaderBackgroundTheme;
  contentWidth: number;
  fontFamily: ReaderFontFamily;
  fontSize: number;
  doubleClickFullscreenMode: boolean;
  horizontalPageTurnMargins: ReaderPageTurnMargins;
  horizontalScrollMargins: ReaderHorizontalScrollMargins;
  letterSpacing: number;
  lineHeight: number;
  paragraphSpacing: number;
  readingDirection: ReaderReadingDirection;
  readingMode: ReaderReadingMode;
  textColor: ReaderColorTheme;
  verticalPageTurnMargins: ReaderPageTurnMargins;
  verticalScrollMargins: ReaderVerticalScrollMargins;
}

export type ReaderAppearanceSettingKey = keyof ReaderAppearanceSettings;
export type ReaderAppearanceOverrides = Partial<ReaderAppearanceSettings>;

export const readerFontFamilies = ['serif', 'sans', 'mono'] as const satisfies readonly ReaderFontFamily[];
export const readerColorThemes = ['primary', 'secondary', 'tertiary', 'white'] as const satisfies readonly ReaderColorTheme[];
export const readerBackgroundThemes = ['light', 'warm', 'dark'] as const satisfies readonly ReaderBackgroundTheme[];
export const readerReadingDirections = ['horizontal', 'vertical'] as const satisfies readonly ReaderReadingDirection[];
export const readerReadingModes = ['scroll', 'pageTurn'] as const satisfies readonly ReaderReadingMode[];

export const readerHorizontalMarginDefault = 1.5;
export const readerVerticalMarginDefault = 4;

export const readerAppearanceSettingsDefaults: ReaderAppearanceSettings = {
  backgroundColor: 'light',
  contentWidth: 42,
  fontFamily: 'serif',
  fontSize: 18,
  doubleClickFullscreenMode: true,
  horizontalPageTurnMargins: {
    bottom: readerVerticalMarginDefault,
    horizontalLocked: true,
    left: readerHorizontalMarginDefault,
    right: readerHorizontalMarginDefault,
    top: readerVerticalMarginDefault,
    verticalLocked: true,
  },
  horizontalScrollMargins: {
    left: readerHorizontalMarginDefault,
    locked: true,
    right: readerHorizontalMarginDefault,
  },
  letterSpacing: 0,
  lineHeight: 1.75,
  paragraphSpacing: 2,
  readingDirection: 'horizontal',
  readingMode: 'scroll',
  textColor: 'primary',
  verticalPageTurnMargins: {
    bottom: readerVerticalMarginDefault,
    horizontalLocked: true,
    left: readerHorizontalMarginDefault,
    right: readerHorizontalMarginDefault,
    top: readerVerticalMarginDefault,
    verticalLocked: true,
  },
  verticalScrollMargins: {
    bottom: readerVerticalMarginDefault,
    locked: true,
    top: readerVerticalMarginDefault,
  },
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
    doubleClickFullscreenMode: typeof value.doubleClickFullscreenMode === 'boolean'
      ? value.doubleClickFullscreenMode
      : readerAppearanceSettingsDefaults.doubleClickFullscreenMode,
    horizontalPageTurnMargins: normalizeReaderPageTurnMargins(
      value.horizontalPageTurnMargins,
      readerAppearanceSettingsDefaults.horizontalPageTurnMargins,
    ),
    horizontalScrollMargins: normalizeReaderHorizontalScrollMargins(
      value.horizontalScrollMargins,
      readerAppearanceSettingsDefaults.horizontalScrollMargins,
    ),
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
    verticalPageTurnMargins: normalizeReaderPageTurnMargins(
      value.verticalPageTurnMargins,
      readerAppearanceSettingsDefaults.verticalPageTurnMargins,
    ),
    verticalScrollMargins: normalizeReaderVerticalScrollMargins(
      value.verticalScrollMargins,
      readerAppearanceSettingsDefaults.verticalScrollMargins,
    ),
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
  return settings;
}

function normalizeNumberSetting(value: unknown, fallback: number, min: number, max: number) {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max ? value : fallback;
}

function normalizeReaderHorizontalScrollMargins(
  value: unknown,
  fallback: ReaderHorizontalScrollMargins,
): ReaderHorizontalScrollMargins {
  const margins = isRecord(value) ? value : {};

  return {
    left: normalizeNumberSetting(margins.left, fallback.left, readerAppearanceRanges.horizontalMargin.min, readerAppearanceRanges.horizontalMargin.max),
    locked: typeof margins.locked === 'boolean' ? margins.locked : fallback.locked,
    right: normalizeNumberSetting(margins.right, fallback.right, readerAppearanceRanges.horizontalMargin.min, readerAppearanceRanges.horizontalMargin.max),
  };
}

function normalizeReaderVerticalScrollMargins(
  value: unknown,
  fallback: ReaderVerticalScrollMargins,
): ReaderVerticalScrollMargins {
  const margins = isRecord(value) ? value : {};

  return {
    bottom: normalizeNumberSetting(margins.bottom, fallback.bottom, readerAppearanceRanges.verticalMargin.min, readerAppearanceRanges.verticalMargin.max),
    locked: typeof margins.locked === 'boolean' ? margins.locked : fallback.locked,
    top: normalizeNumberSetting(margins.top, fallback.top, readerAppearanceRanges.verticalMargin.min, readerAppearanceRanges.verticalMargin.max),
  };
}

function normalizeReaderPageTurnMargins(
  value: unknown,
  fallback: ReaderPageTurnMargins,
): ReaderPageTurnMargins {
  const margins = isRecord(value) ? value : {};

  return {
    bottom: normalizeNumberSetting(margins.bottom, fallback.bottom, readerAppearanceRanges.verticalMargin.min, readerAppearanceRanges.verticalMargin.max),
    horizontalLocked: typeof margins.horizontalLocked === 'boolean' ? margins.horizontalLocked : fallback.horizontalLocked,
    left: normalizeNumberSetting(margins.left, fallback.left, readerAppearanceRanges.horizontalMargin.min, readerAppearanceRanges.horizontalMargin.max),
    right: normalizeNumberSetting(margins.right, fallback.right, readerAppearanceRanges.horizontalMargin.min, readerAppearanceRanges.horizontalMargin.max),
    top: normalizeNumberSetting(margins.top, fallback.top, readerAppearanceRanges.verticalMargin.min, readerAppearanceRanges.verticalMargin.max),
    verticalLocked: typeof margins.verticalLocked === 'boolean' ? margins.verticalLocked : fallback.verticalLocked,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
