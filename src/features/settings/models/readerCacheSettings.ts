import {
  type ReaderCacheSettingKey,
  type ReaderCacheSettings,
} from '@/features/reader/config/cacheSettings';
import {messages} from '@/i18n';

export type ReaderCacheSettingsDraft = Record<ReaderCacheSettingKey, string>;

export interface ReaderCacheSettingDefinition {
  key: ReaderCacheSettingKey;
  label: string;
}

export const readerCacheSettingDefinitions: ReaderCacheSettingDefinition[] = [
  {
    key: 'imageCacheLimitMb',
    label: messages.settings.readerCacheForm.imageCacheLimitMb,
  },
  {
    key: 'textCacheLimitMb',
    label: messages.settings.readerCacheForm.textCacheLimitMb,
  },
  {
    key: 'preloadAheadChapterCount',
    label: messages.settings.readerCacheForm.preloadAheadChapterCount,
  },
  {
    key: 'preloadBehindChapterCount',
    label: messages.settings.readerCacheForm.preloadBehindChapterCount,
  },
  {
    key: 'imageWarmAheadChapterCount',
    label: messages.settings.readerCacheForm.imageWarmAheadChapterCount,
  },
  {
    key: 'imageKeepBehindChapterCount',
    label: messages.settings.readerCacheForm.imageKeepBehindChapterCount,
  },
  {
    key: 'mangaPreloadAheadPageCount',
    label: messages.settings.readerCacheForm.mangaPreloadAheadPageCount,
  },
  {
    key: 'mangaKeepBehindPageCount',
    label: messages.settings.readerCacheForm.mangaKeepBehindPageCount,
  },
];

export function toReaderCacheSettingsDraft(settings: ReaderCacheSettings): ReaderCacheSettingsDraft {
  return {
    imageCacheLimitMb: String(settings.imageCacheLimitMb),
    textCacheLimitMb: String(settings.textCacheLimitMb),
    preloadAheadChapterCount: String(settings.preloadAheadChapterCount),
    preloadBehindChapterCount: String(settings.preloadBehindChapterCount),
    imageWarmAheadChapterCount: String(settings.imageWarmAheadChapterCount),
    imageKeepBehindChapterCount: String(settings.imageKeepBehindChapterCount),
    mangaPreloadAheadPageCount: String(settings.mangaPreloadAheadPageCount),
    mangaKeepBehindPageCount: String(settings.mangaKeepBehindPageCount),
  };
}

export function validateReaderCacheSettingsDraft(draft: ReaderCacheSettingsDraft): {
  errors: Partial<Record<ReaderCacheSettingKey, string>>;
  settings: ReaderCacheSettings | null;
} {
  const errors: Partial<Record<ReaderCacheSettingKey, string>> = {};
  const settings: Partial<ReaderCacheSettings> = {};

  for (const definition of readerCacheSettingDefinitions) {
    const nextValue = parseSettingValue(draft[definition.key]);

    if (nextValue === undefined) {
      errors[definition.key] = messages.settings.readerCacheForm.invalidValue;
      continue;
    }

    settings[definition.key] = nextValue;
  }

  if (Object.keys(errors).length > 0) {
    return {errors, settings: null};
  }

  return {errors, settings: settings as ReaderCacheSettings};
}

function parseSettingValue(value: string): number | undefined {
  const normalizedValue = value.trim();

  if (!normalizedValue) {
    return undefined;
  }

  if (!/^-?\d+$/.test(normalizedValue)) {
    return undefined;
  }

  const parsedValue = Number.parseInt(normalizedValue, 10);

  return parsedValue >= -1 ? parsedValue : undefined;
}
