import type {
  MangaReaderAppearanceSettingsRecord,
  MangaReaderPageLayoutMode,
  ReaderAppearanceSettingsRecord,
  ReaderHorizontalScrollMarginsRecord,
  ReaderPageTurnMarginsRecord,
  ReaderVerticalScrollMarginsRecord,
} from '../../types.js';
import {isRequestRecord, parseNumberSettingValue} from './settingsRequestParserUtils.js';

export function parseReaderAppearanceSettingsInput(body: unknown):
  | {success: true; data: ReaderAppearanceSettingsRecord}
  | {success: false; error: string} {
  if (!isRequestRecord(body)) {
    return {success: false, error: 'Invalid request body.'};
  }

  const fontSize = parseNumberSettingValue(body.fontSize, 12, 28);
  const lineHeight = parseNumberSettingValue(body.lineHeight, 1.3, 2.2);
  const paragraphSpacing = parseNumberSettingValue(body.paragraphSpacing, 0.75, 4);
  const letterSpacing = parseNumberSettingValue(body.letterSpacing, 0, 0.12);
  const contentWidth = parseNumberSettingValue(body.contentWidth, 30, 56);
  const horizontalPageTurnMargins = parseReaderPageTurnMargins(body.horizontalPageTurnMargins);
  const horizontalScrollMargins = parseReaderHorizontalScrollMargins(body.horizontalScrollMargins);
  const verticalPageTurnMargins = parseReaderPageTurnMargins(body.verticalPageTurnMargins);
  const verticalScrollMargins = parseReaderVerticalScrollMargins(body.verticalScrollMargins);

  if (
    fontSize === null || lineHeight === null || paragraphSpacing === null ||
    letterSpacing === null || contentWidth === null
  ) {
    return {success: false, error: 'Reader appearance numeric settings are out of range.'};
  }

  if (
    horizontalPageTurnMargins === null || horizontalScrollMargins === null ||
    verticalPageTurnMargins === null || verticalScrollMargins === null
  ) {
    return {success: false, error: 'Reader margin settings are invalid.'};
  }

  if (!isReaderFontFamily(body.fontFamily)) {
    return {success: false, error: 'Reader font family is invalid.'};
  }

  if (!isReaderColorTheme(body.textColor)) {
    return {success: false, error: 'Reader text color is invalid.'};
  }

  if (!isReaderBackgroundTheme(body.backgroundColor)) {
    return {success: false, error: 'Reader background color is invalid.'};
  }

  if (!isReaderReadingDirection(body.readingDirection)) {
    return {success: false, error: 'Reader reading direction is invalid.'};
  }

  if (!isReaderReadingMode(body.readingMode)) {
    return {success: false, error: 'Reader reading mode is invalid.'};
  }

  if (typeof body.doubleClickFullscreenMode !== 'boolean') {
    return {success: false, error: 'Reader double-click fullscreen setting is invalid.'};
  }

  return {
    success: true,
    data: {
      backgroundColor: body.backgroundColor,
      contentWidth,
      fontFamily: body.fontFamily,
      fontSize,
      doubleClickFullscreenMode: body.doubleClickFullscreenMode,
      horizontalPageTurnMargins,
      horizontalScrollMargins,
      letterSpacing,
      lineHeight,
      paragraphSpacing,
      readingDirection: body.readingDirection,
      readingMode: body.readingMode,
      textColor: body.textColor,
      verticalPageTurnMargins,
      verticalScrollMargins,
    },
  };
}

export function parseMangaReaderAppearanceSettingsInput(body: unknown):
  | {success: true; data: MangaReaderAppearanceSettingsRecord}
  | {success: false; error: string} {
  if (!isRequestRecord(body)) {
    return {success: false, error: 'Invalid request body.'};
  }

  const pageScale = parseNumberSettingValue(body.pageScale, 60, 160);

  if (pageScale === null) {
    return {success: false, error: 'Manga reader page scale is out of range.'};
  }

  if (!isMangaReaderBackgroundColor(body.backgroundColor)) {
    return {success: false, error: 'Manga reader background color is invalid.'};
  }

  if (!isMangaReaderPageLayoutMode(body.pageLayoutMode)) {
    return {success: false, error: 'Manga reader page layout mode is invalid.'};
  }

  if (!isMangaReaderPageTurnDirection(body.pageTurnDirection)) {
    return {success: false, error: 'Manga reader page turn direction is invalid.'};
  }

  if (!isMangaReaderReadingMode(body.readingMode)) {
    return {success: false, error: 'Manga reader reading mode is invalid.'};
  }

  if (typeof body.doubleClickFullscreenMode !== 'boolean') {
    return {success: false, error: 'Manga reader double-click fullscreen setting is invalid.'};
  }

  if (typeof body.doublePageIncludesCover !== 'boolean') {
    return {success: false, error: 'Manga reader double-page cover setting is invalid.'};
  }

  return {
    success: true,
    data: {
      backgroundColor: body.backgroundColor,
      doubleClickFullscreenMode: body.doubleClickFullscreenMode,
      doublePageIncludesCover: body.doublePageIncludesCover,
      pageLayoutMode: body.pageLayoutMode,
      pageScale,
      pageTurnDirection: body.pageTurnDirection,
      readingMode: body.readingMode,
    },
  };
}

function parseReaderHorizontalScrollMargins(value: unknown): ReaderHorizontalScrollMarginsRecord | null {
  if (!isRequestRecord(value) || typeof value.locked !== 'boolean') {
    return null;
  }

  const left = parseNumberSettingValue(value.left, 0, 8);
  const right = parseNumberSettingValue(value.right, 0, 8);

  return left === null || right === null ? null : {left, locked: value.locked, right};
}

function parseReaderVerticalScrollMargins(value: unknown): ReaderVerticalScrollMarginsRecord | null {
  if (!isRequestRecord(value) || typeof value.locked !== 'boolean') {
    return null;
  }

  const bottom = parseNumberSettingValue(value.bottom, 0, 10);
  const top = parseNumberSettingValue(value.top, 0, 10);

  return bottom === null || top === null ? null : {bottom, locked: value.locked, top};
}

function parseReaderPageTurnMargins(value: unknown): ReaderPageTurnMarginsRecord | null {
  if (
    !isRequestRecord(value) || typeof value.horizontalLocked !== 'boolean' ||
    typeof value.verticalLocked !== 'boolean'
  ) {
    return null;
  }

  const bottom = parseNumberSettingValue(value.bottom, 0, 10);
  const left = parseNumberSettingValue(value.left, 0, 8);
  const right = parseNumberSettingValue(value.right, 0, 8);
  const top = parseNumberSettingValue(value.top, 0, 10);

  return bottom === null || left === null || right === null || top === null
    ? null
    : {
      bottom,
      horizontalLocked: value.horizontalLocked,
      left,
      right,
      top,
      verticalLocked: value.verticalLocked,
    };
}

function isReaderFontFamily(value: unknown): value is ReaderAppearanceSettingsRecord['fontFamily'] {
  return value === 'serif' || value === 'sans' || value === 'mono';
}

function isReaderColorTheme(value: unknown): value is ReaderAppearanceSettingsRecord['textColor'] {
  return value === 'primary' || value === 'secondary' || value === 'tertiary' || value === 'white';
}

function isReaderBackgroundTheme(value: unknown): value is ReaderAppearanceSettingsRecord['backgroundColor'] {
  return value === 'light' || value === 'warm' || value === 'dark';
}

function isReaderReadingDirection(value: unknown): value is ReaderAppearanceSettingsRecord['readingDirection'] {
  return value === 'horizontal' || value === 'vertical';
}

function isReaderReadingMode(value: unknown): value is ReaderAppearanceSettingsRecord['readingMode'] {
  return value === 'scroll' || value === 'pageTurn';
}

function isMangaReaderBackgroundColor(
  value: unknown,
): value is MangaReaderAppearanceSettingsRecord['backgroundColor'] {
  return value === 'white' || value === 'gray' || value === 'black';
}

function isMangaReaderPageLayoutMode(value: unknown): value is MangaReaderPageLayoutMode {
  return value === 'adaptive' || value === 'original' || value === 'single' || value === 'double';
}

function isMangaReaderPageTurnDirection(
  value: unknown,
): value is MangaReaderAppearanceSettingsRecord['pageTurnDirection'] {
  return value === 'leftToRight' || value === 'rightToLeft';
}

function isMangaReaderReadingMode(value: unknown): value is MangaReaderAppearanceSettingsRecord['readingMode'] {
  return value === 'scroll' || value === 'pageTurn';
}
