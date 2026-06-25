import type {CSSProperties} from 'react';

import {
  isReaderAppearanceSettingKey,
  normalizeReaderAppearanceSettings,
  readerHorizontalMarginDefault,
  readerVerticalMarginDefault,
  readerAppearanceSettingsDefaults,
  type ReaderAppearanceOverrides,
  type ReaderAppearanceSettingKey,
  type ReaderAppearanceSettings,
} from '@/features/reader/config/appearanceSettings';
import {
  getReaderHorizontalScrollMargins,
  getReaderVerticalScrollMargins,
} from '@/features/reader/models/readerMargins';
import {isVerticalScrollReader} from './readerScrollAxis';

const bookAppearanceOverridesStorageKey = 'koyomi.reader.bookAppearanceOverrides.v1';

export type ReaderAppearanceScope = 'book' | 'global' | 'shelf';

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

export function clearBookReaderAppearanceOverride<K extends ReaderAppearanceSettingKey>(
  bookId: string,
  key: K,
) {
  const overridesByBookId = readBookReaderAppearanceOverridesByBookId();
  const nextBookOverrides = {
    ...(overridesByBookId[bookId] ?? {}),
  };

  delete nextBookOverrides[key];

  if (Object.keys(nextBookOverrides).length > 0) {
    overridesByBookId[bookId] = normalizeReaderAppearanceOverrides(nextBookOverrides);
  } else {
    delete overridesByBookId[bookId];
  }

  window.localStorage.setItem(bookAppearanceOverridesStorageKey, JSON.stringify(overridesByBookId));

  return overridesByBookId[bookId] ?? {};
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
  if (isVerticalScrollReader(settings)) {
    const margins = getReaderVerticalScrollMargins(settings);

    return {
      marginLeft: '0',
      marginRight: '0',
      maxWidth: 'none',
      minHeight: '100dvh',
      minWidth: '100dvw',
      paddingBottom: `${margins.bottom}rem`,
      paddingLeft: `${readerHorizontalMarginDefault}rem`,
      paddingRight: `${readerHorizontalMarginDefault}rem`,
      paddingTop: `${margins.top}rem`,
      transform: 'translateY(0)',
      transitionDuration: '0ms',
      transitionProperty: 'transform',
      width: 'max-content',
    };
  }

  const margins = getReaderHorizontalScrollMargins(settings);

  return {
    maxWidth: `${settings.contentWidth}rem`,
    paddingBottom: `${readerVerticalMarginDefault}rem`,
    paddingLeft: `${margins.left}rem`,
    paddingRight: `${margins.right}rem`,
    paddingTop: `${readerVerticalMarginDefault}rem`,
    transform: 'translateY(0)',
    transitionDuration: '0ms',
    transitionProperty: 'transform',
  };
}

export function getReaderContentStyle(settings: ReaderAppearanceSettings): CSSProperties {
  const isVerticalScroll = isVerticalScrollReader(settings);
  const verticalScrollMargins = getReaderVerticalScrollMargins(settings);
  const verticalContentHeight =
    `max(12rem, calc(100dvh - ${verticalScrollMargins.top + verticalScrollMargins.bottom}rem))`;

  return {
    WebkitTouchCallout: 'none',
    WebkitUserSelect: 'text',
    color: textColorValues[settings.textColor],
    fontFamily: fontFamilyValues[settings.fontFamily],
    fontSize: `${settings.fontSize}px`,
    height: isVerticalScroll ? verticalContentHeight : undefined,
    letterSpacing: `${settings.letterSpacing}em`,
    lineHeight: settings.lineHeight,
    minHeight: isVerticalScroll ? '28rem' : undefined,
    textOrientation: settings.readingDirection === 'vertical' ? 'mixed' : undefined,
    userSelect: 'text',
    width: isVerticalScroll ? 'max-content' : undefined,
    writingMode: settings.readingDirection === 'vertical' ? 'vertical-rl' : undefined,
  };
}

export function getReaderParagraphStyle(settings: ReaderAppearanceSettings): CSSProperties {
  if (isVerticalScrollReader(settings)) {
    return {
      marginBottom: 0,
      marginLeft: `${settings.paragraphSpacing}rem`,
    };
  }

  return {
    marginBottom: `${settings.paragraphSpacing}rem`,
  };
}

export function getReaderHeadingStyle(settings: ReaderAppearanceSettings): CSSProperties {
  const isVerticalScroll = isVerticalScrollReader(settings);
  const headingSpacing = Math.max(settings.paragraphSpacing + 1, 2);

  return {
    color: textColorValues[settings.textColor],
    fontFamily: fontFamilyValues.sans,
    fontSize: `${Math.max(settings.fontSize + 8, 24)}px`,
    fontWeight: 700,
    lineHeight: 1.2,
    marginBottom: isVerticalScroll ? 0 : `${headingSpacing}rem`,
    marginLeft: isVerticalScroll ? `${headingSpacing}rem` : undefined,
    textAlign: 'center',
  };
}

export function getReaderSectionHeadingStyle(settings: ReaderAppearanceSettings): CSSProperties {
  if (isVerticalScrollReader(settings)) {
    return {
      marginBottom: 0,
      marginLeft: `${Math.max(settings.paragraphSpacing, 1.5)}rem`,
    };
  }

  return {};
}

export function normalizeReaderAppearanceOverrides(value: ReaderAppearanceOverrides) {
  const overrides: ReaderAppearanceOverrides = {};
  const normalizedSettings = normalizeReaderAppearanceSettings(value);

  for (const [key, settingValue] of Object.entries(value)) {
    if (!isReaderAppearanceSettingKey(key)) {
      continue;
    }

    const normalizedValue = normalizedSettings[key];

    if (isMatchingSettingValue(settingValue, normalizedValue)) {
      overrides[key] = normalizedValue as never;
    }
  }

  return overrides;
}

function isMatchingSettingValue(value: unknown, normalizedValue: unknown) {
  return typeof normalizedValue === 'object' && normalizedValue !== null
    ? JSON.stringify(value) === JSON.stringify(normalizedValue)
    : value === normalizedValue;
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
