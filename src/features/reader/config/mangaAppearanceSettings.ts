export type MangaReaderBackgroundColor = 'white' | 'gray' | 'black';

export interface MangaReaderAppearanceSettings {
  backgroundColor: MangaReaderBackgroundColor;
  pageScale: number;
}

export type MangaReaderAppearanceSettingKey = keyof MangaReaderAppearanceSettings;
export type MangaReaderAppearanceOverrides = Partial<MangaReaderAppearanceSettings>;

export const mangaReaderBackgroundColors = ['white', 'gray', 'black'] as const satisfies readonly MangaReaderBackgroundColor[];

export const mangaReaderAppearanceSettingsDefaults: MangaReaderAppearanceSettings = {
  backgroundColor: 'white',
  pageScale: 100,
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
