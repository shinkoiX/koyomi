import type {CSSProperties} from 'react';

import {
  isReaderAppearanceSettingKey,
  normalizeReaderAppearanceSettings,
  readerAppearanceSettingsDefaults,
  type ReaderAppearanceOverrides,
  type ReaderAppearanceSettingKey,
  type ReaderAppearanceSettings,
} from '@/features/reader/config/appearanceSettings';

const bookAppearanceOverridesStorageKey = 'koyomi.reader.bookAppearanceOverrides.v1';

const fontFamilyValues: Record<ReaderAppearanceSettings['fontFamily'], string> = {
  mono: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
  sans: 'ui-sans-serif, system-ui, sans-serif',
  serif: 'ui-serif, Georgia, Cambria, "Times New Roman", Times, serif',
};

const textColorValues: Record<ReaderAppearanceSettings['textColor'], string> = {
  primary: 'var(--color-reader-text)',
  secondary: 'var(--color-fg-secondary)',
  tertiary: 'var(--color-fg-tertiary)',
  white: 'var(--color-surface)',
};

export function readBookReaderAppearanceOverrides(bookId: string): ReaderAppearanceOverrides {
  return readBookReaderAppearanceOverridesByBookId()[bookId] ?? {};
}

export function writeBookReaderAppearanceOverride<K extends ReaderAppearanceSettingKey>(
  bookId: string,
  key: K,
  value: ReaderAppearanceSettings[K],
) {
  const overridesByBookId = readBookReaderAppearanceOverridesByBookId();
  const nextBookOverrides = normalizeReaderAppearanceOverrides({
    ...(overridesByBookId[bookId] ?? {}),
    [key]: value,
  });

  window.localStorage.setItem(bookAppearanceOverridesStorageKey, JSON.stringify({
    ...overridesByBookId,
    [bookId]: nextBookOverrides,
  }));

  return nextBookOverrides;
}

export function clearBookReaderAppearanceOverrides(bookId: string) {
  const overridesByBookId = readBookReaderAppearanceOverridesByBookId();
  delete overridesByBookId[bookId];
  window.localStorage.setItem(bookAppearanceOverridesStorageKey, JSON.stringify(overridesByBookId));
}

export function getReaderSurfaceClassName(backgroundColor: ReaderAppearanceSettings['backgroundColor']) {
  if (backgroundColor === 'warm') {
    return 'bg-surface-reader-warm';
  }

  if (backgroundColor === 'dark') {
    return 'bg-surface-reader-dark';
  }

  return 'bg-surface-reader';
}

export function getReaderContentContainerStyle(settings: ReaderAppearanceSettings): CSSProperties {
  return {
    maxWidth: `${settings.contentWidth}rem`,
    transform: 'translateY(0)',
    transitionDuration: '0ms',
    transitionProperty: 'transform',
  };
}

export function getReaderContentStyle(settings: ReaderAppearanceSettings): CSSProperties {
  return {
    WebkitTouchCallout: 'none',
    WebkitUserSelect: 'text',
    color: textColorValues[settings.textColor],
    fontFamily: fontFamilyValues[settings.fontFamily],
    fontSize: `${settings.fontSize}px`,
    letterSpacing: `${settings.letterSpacing}em`,
    lineHeight: settings.lineHeight,
    textOrientation: settings.readingStyle === 'vertical' ? 'mixed' : undefined,
    userSelect: 'text',
    writingMode: settings.readingStyle === 'vertical' ? 'vertical-rl' : undefined,
  };
}

export function getReaderParagraphStyle(settings: ReaderAppearanceSettings): CSSProperties {
  return {
    marginBottom: `${settings.paragraphSpacing}rem`,
  };
}

export function getReaderHeadingStyle(settings: ReaderAppearanceSettings): CSSProperties {
  return {
    color: textColorValues[settings.textColor],
    fontFamily: fontFamilyValues.sans,
    fontSize: `${Math.max(settings.fontSize + 8, 24)}px`,
    fontWeight: 700,
    lineHeight: 1.2,
    marginBottom: `${Math.max(settings.paragraphSpacing + 1, 2)}rem`,
    textAlign: 'center',
  };
}

export function normalizeReaderAppearanceOverrides(value: ReaderAppearanceOverrides) {
  const overrides: ReaderAppearanceOverrides = {};
  const normalizedSettings = normalizeReaderAppearanceSettings(value);

  for (const [key, settingValue] of Object.entries(value)) {
    if (!isReaderAppearanceSettingKey(key)) {
      continue;
    }

    if (normalizedSettings[key] === settingValue) {
      overrides[key] = settingValue as never;
    }
  }

  return overrides;
}

function readBookReaderAppearanceOverridesByBookId() {
  const storedValue = window.localStorage.getItem(bookAppearanceOverridesStorageKey);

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

  const overridesByBookId: Record<string, ReaderAppearanceOverrides> = {};

  for (const [bookId, overrides] of Object.entries(parsedValue as Record<string, unknown>)) {
    if (typeof overrides === 'object' && overrides !== null) {
      overridesByBookId[bookId] = normalizeReaderAppearanceOverrides(overrides as ReaderAppearanceOverrides);
    }
  }

  return overridesByBookId;
}
