import {useEffect, useRef, useState} from 'react';

import {
  type ReaderCacheSettingKey,
  type ReaderCacheSettings,
  readerCacheSettingsDefaults,
} from '@/features/reader/config/cacheSettings';
import {messages} from '@/i18n';
import {libraryGateway} from '@/services/library/libraryGateway';
import {themeClasses} from '@/theme/tokens';

import {SectionLabel, SectionTitle} from './SettingsPrimitives';

type ReaderCacheSettingsDraft = Record<ReaderCacheSettingKey, string>;

interface ReaderCacheSettingDefinition {
  key: ReaderCacheSettingKey;
  label: string;
}

const settingDefinitions: ReaderCacheSettingDefinition[] = [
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
];

export function ReaderCacheSettingsPanel() {
  const [draft, setDraft] = useState<ReaderCacheSettingsDraft>(() => toDraft(readerCacheSettingsDefaults));
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const saveRequestIdRef = useRef(0);

  useEffect(() => {
    let isCancelled = false;

    async function loadSettings() {
      setIsLoading(true);

      try {
        const settings = await libraryGateway.getReaderCacheSettings();

        if (isCancelled) {
          return;
        }

        setDraft(toDraft(settings));
        setErrorMessage(null);
      } catch (error) {
        if (isCancelled) {
          return;
        }

        setErrorMessage(error instanceof Error ? error.message : messages.settings.readerCacheForm.loadFailed);
      } finally {
        if (!isCancelled) {
          setIsLoading(false);
        }
      }
    }

    void loadSettings();

    return () => {
      isCancelled = true;
    };
  }, []);

  async function persistSettings(nextSettings: ReaderCacheSettings) {
    const requestId = ++saveRequestIdRef.current;
    setIsSaving(true);

    try {
      const savedSettings = await libraryGateway.updateReaderCacheSettings(nextSettings);

      if (saveRequestIdRef.current !== requestId) {
        return;
      }

      setDraft(toDraft(savedSettings));
      setErrorMessage(null);
    } catch (error) {
      if (saveRequestIdRef.current !== requestId) {
        return;
      }

      setErrorMessage(error instanceof Error ? error.message : messages.settings.readerCacheForm.saveFailed);
    } finally {
      if (saveRequestIdRef.current === requestId) {
        setIsSaving(false);
      }
    }
  }

  function handleDraftChange(key: ReaderCacheSettingKey, value: string) {
    const nextDraft = {
      ...draft,
      [key]: value,
    };

    setDraft(nextDraft);
    setErrorMessage(null);

    const nextValidation = validateDraft(nextDraft);

    if (nextValidation.settings) {
      void persistSettings(nextValidation.settings);
    }
  }

  function handleResetToDefault() {
    setDraft(toDraft(readerCacheSettingsDefaults));
    setErrorMessage(null);
    void persistSettings(readerCacheSettingsDefaults);
  }

  return (
    <div className="max-w-2xl space-y-8">
      <SectionTitle>{messages.settings.readerCacheTitle}</SectionTitle>

      <div className="space-y-6">
        {settingDefinitions.map((definition) => {
          const error = validateDraft(draft).errors[definition.key];

          return (
            <div key={definition.key}>
              <SectionLabel>{definition.label}</SectionLabel>
              <input
                className="mt-2 w-full border-b border-fg-tertiary/30 bg-transparent px-1 py-3 text-base text-fg-primary outline-none transition-colors focus:border-accent"
                onChange={(event) => {
                  handleDraftChange(definition.key, event.target.value);
                }}
                disabled={isLoading}
                spellCheck={false}
                type="text"
                value={draft[definition.key]}
              />
              {error ? <p className="mt-2 text-sm text-red-600">{error}</p> : null}
            </div>
          );
        })}
      </div>

      {errorMessage ? <p className="text-sm text-red-600">{errorMessage}</p> : null}

      <div>
        <button
          className={themeClasses.controlButton}
          disabled={isLoading || isSaving}
          onClick={handleResetToDefault}
          type="button"
        >
          {messages.common.default}
        </button>
      </div>
    </div>
  );
}

function toDraft(settings: ReaderCacheSettings): ReaderCacheSettingsDraft {
  return {
    imageCacheLimitMb: stringifyValue(settings.imageCacheLimitMb),
    textCacheLimitMb: stringifyValue(settings.textCacheLimitMb),
    preloadAheadChapterCount: stringifyValue(settings.preloadAheadChapterCount),
    preloadBehindChapterCount: stringifyValue(settings.preloadBehindChapterCount),
    imageWarmAheadChapterCount: stringifyValue(settings.imageWarmAheadChapterCount),
    imageKeepBehindChapterCount: stringifyValue(settings.imageKeepBehindChapterCount),
  };
}

function stringifyValue(value: number) {
  return String(value);
}

function validateDraft(draft: ReaderCacheSettingsDraft): {
  errors: Partial<Record<ReaderCacheSettingKey, string>>;
  settings: ReaderCacheSettings | null;
} {
  const errors: Partial<Record<ReaderCacheSettingKey, string>> = {};
  const settings: Partial<ReaderCacheSettings> = {};

  for (const definition of settingDefinitions) {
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
