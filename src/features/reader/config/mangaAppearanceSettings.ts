export type MangaReaderBackgroundColor = 'white' | 'gray' | 'black';
export type MangaReaderReadingMode = 'scroll' | 'pageTurn';
export type MangaReaderPageTurnDirection = 'rightToLeft' | 'leftToRight';

export interface MangaReaderAppearanceSettings {
  backgroundColor: MangaReaderBackgroundColor;
  pageScale: number;
  pageTurnDirection: MangaReaderPageTurnDirection;
  readingMode: MangaReaderReadingMode;
}

export type MangaReaderAppearanceSettingKey = keyof MangaReaderAppearanceSettings;
export type MangaReaderAppearanceOverrides = Partial<MangaReaderAppearanceSettings>;

export const mangaReaderBackgroundColors = ['white', 'gray', 'black'] as const satisfies readonly MangaReaderBackgroundColor[];
export const mangaReaderReadingModes = ['scroll', 'pageTurn'] as const satisfies readonly MangaReaderReadingMode[];
export const mangaReaderPageTurnDirections = ['rightToLeft', 'leftToRight'] as const satisfies readonly MangaReaderPageTurnDirection[];

export const mangaReaderAppearanceSettingsDefaults: MangaReaderAppearanceSettings = {
  backgroundColor: 'black',
  pageScale: 100,
  pageTurnDirection: 'rightToLeft',
  readingMode: 'pageTurn',
};

export const mangaReaderAppearanceRanges = {
  pageScale: {min: 60, max: 160, step: 5},
} as const;

export function mergeMangaReaderAppearanceSettings(
  defaults: MangaReaderAppearanceSettings,
  overrides: MangaReaderAppearanceOverrides,
): MangaReaderAppearanceSettings {
  return normalizeMangaReaderAppearanceSettings({
    ...defaults,
    ...overrides,
  });
}

export function normalizeMangaReaderAppearanceSettings(
  value: MangaReaderAppearanceOverrides,
): MangaReaderAppearanceSettings {
  return {
    backgroundColor: mangaReaderBackgroundColors.includes(value.backgroundColor as MangaReaderBackgroundColor)
      ? value.backgroundColor as MangaReaderBackgroundColor
      : mangaReaderAppearanceSettingsDefaults.backgroundColor,
    pageScale: normalizeNumberSetting(
      value.pageScale,
      mangaReaderAppearanceSettingsDefaults.pageScale,
      mangaReaderAppearanceRanges.pageScale.min,
      mangaReaderAppearanceRanges.pageScale.max,
    ),
    pageTurnDirection: mangaReaderPageTurnDirections.includes(
      value.pageTurnDirection as MangaReaderPageTurnDirection,
    )
      ? value.pageTurnDirection as MangaReaderPageTurnDirection
      : mangaReaderAppearanceSettingsDefaults.pageTurnDirection,
    readingMode: mangaReaderReadingModes.includes(value.readingMode as MangaReaderReadingMode)
      ? value.readingMode as MangaReaderReadingMode
      : mangaReaderAppearanceSettingsDefaults.readingMode,
  };
}

export function isMangaReaderAppearanceSettingKey(
  value: string,
): value is MangaReaderAppearanceSettingKey {
  return value in mangaReaderAppearanceSettingsDefaults;
}

function normalizeNumberSetting(value: unknown, fallback: number, min: number, max: number) {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max ? value : fallback;
}
