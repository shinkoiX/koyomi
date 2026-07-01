import type {CSSProperties} from 'react';

import {
  isMangaReaderAppearanceSettingKey,
  normalizeMangaReaderAppearanceSettings,
  type MangaReaderAppearanceOverrides,
  type MangaReaderAppearanceSettingKey,
  type MangaReaderAppearanceSettings,
} from '@/features/reader/config/mangaAppearanceSettings';

const bookMangaAppearanceOverridesStorageKey = 'koyomi.reader.bookMangaAppearanceOverrides.v1';

export function readBookMangaReaderAppearanceOverrides(bookId: string): MangaReaderAppearanceOverrides {
  return readBookMangaReaderAppearanceOverridesByBookId()[bookId] ?? {};
}

export function writeBookMangaReaderAppearanceOverride<K extends MangaReaderAppearanceSettingKey>(
  bookId: string,
  key: K,
  value: MangaReaderAppearanceSettings[K],
) {
  const overridesByBookId = readBookMangaReaderAppearanceOverridesByBookId();
  const nextBookOverrides = normalizeMangaReaderAppearanceOverrides({
    ...(overridesByBookId[bookId] ?? {}),
    [key]: value,
  });

  window.localStorage.setItem(bookMangaAppearanceOverridesStorageKey, JSON.stringify({
    ...overridesByBookId,
    [bookId]: nextBookOverrides,
  }));

  return nextBookOverrides;
}

export function clearBookMangaReaderAppearanceOverrides(bookId: string) {
  const overridesByBookId = readBookMangaReaderAppearanceOverridesByBookId();
  delete overridesByBookId[bookId];
  window.localStorage.setItem(bookMangaAppearanceOverridesStorageKey, JSON.stringify(overridesByBookId));
}

export function clearBookMangaReaderAppearanceOverride<K extends MangaReaderAppearanceSettingKey>(
  bookId: string,
  key: K,
) {
  const overridesByBookId = readBookMangaReaderAppearanceOverridesByBookId();
  const nextBookOverrides = {
    ...(overridesByBookId[bookId] ?? {}),
  };

  delete nextBookOverrides[key];

  if (Object.keys(nextBookOverrides).length > 0) {
    overridesByBookId[bookId] = normalizeMangaReaderAppearanceOverrides(nextBookOverrides);
  } else {
    delete overridesByBookId[bookId];
  }

  window.localStorage.setItem(bookMangaAppearanceOverridesStorageKey, JSON.stringify(overridesByBookId));

  return overridesByBookId[bookId] ?? {};
}

export function getMangaReaderSurfaceClassName(
  backgroundColor: MangaReaderAppearanceSettings['backgroundColor'],
) {
  if (backgroundColor === 'gray') {
    return 'bg-surface-manga-gray';
  }

  if (backgroundColor === 'black') {
    return 'bg-surface-manga-black';
  }

  return 'bg-surface-manga-white';
}

export function getMangaReaderPageStackStyle(settings: MangaReaderAppearanceSettings): CSSProperties {
  return {
    flexShrink: 0,
    width: `${settings.pageScale}%`,
  };
}

export function getMangaReaderPageTurnImageStyle(settings: MangaReaderAppearanceSettings): CSSProperties {
  return {
    maxHeight: `${settings.pageScale}dvh`,
  };
}

export function normalizeMangaReaderAppearanceOverrides(value: MangaReaderAppearanceOverrides) {
  const overrides: MangaReaderAppearanceOverrides = {};
  const normalizedSettings = normalizeMangaReaderAppearanceSettings(value);

  for (const [key, settingValue] of Object.entries(value)) {
    if (!isMangaReaderAppearanceSettingKey(key)) {
      continue;
    }

    const normalizedValue = normalizedSettings[key];

    if (settingValue === normalizedValue) {
      overrides[key] = normalizedValue as never;
    }
  }

  return overrides;
}

function readBookMangaReaderAppearanceOverridesByBookId() {
  const storedValue = window.localStorage.getItem(bookMangaAppearanceOverridesStorageKey);

  if (!storedValue) {
    return {};
  }

  let parsedValue: unknown;

  try {
    parsedValue = JSON.parse(storedValue);
  } catch {
    return {};
  }

  if (typeof parsedValue !== 'object' || parsedValue === null || Array.isArray(parsedValue)) {
    return {};
  }

  const overridesByBookId: Record<string, MangaReaderAppearanceOverrides> = {};

  for (const [bookId, overrides] of Object.entries(parsedValue as Record<string, unknown>)) {
    if (typeof overrides === 'object' && overrides !== null) {
      overridesByBookId[bookId] = normalizeMangaReaderAppearanceOverrides(
        overrides as MangaReaderAppearanceOverrides,
      );
    }
  }

  return overridesByBookId;
}
