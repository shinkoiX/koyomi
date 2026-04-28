import {useEffect, useRef, useState} from 'react';

import {
  type ReaderCacheSettingKey,
  type ReaderCacheSettings,
  readerCacheSettingsDefaults,
} from '@/features/reader/config/cacheSettings';
import {
  type ReaderCacheSettingsDraft,
  toReaderCacheSettingsDraft,
  validateReaderCacheSettingsDraft,
} from '@/features/settings/models/readerCacheSettings';
import {messages} from '@/i18n';
import {libraryGateway} from '@/services/library/libraryGateway';

export function useReaderCacheSettingsViewModel() {
  const [draft, setDraft] = useState<ReaderCacheSettingsDraft>(() =>
    toReaderCacheSettingsDraft(readerCacheSettingsDefaults),
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const saveRequestIdRef = useRef(0);
  const validation = validateReaderCacheSettingsDraft(draft);

  useEffect(() => {
    let isCancelled = false;

    async function loadSettings() {
      setIsLoading(true);

      try {
        const settings = await libraryGateway.getReaderCacheSettings();

        if (isCancelled) {
          return;
        }

        setDraft(toReaderCacheSettingsDraft(settings));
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

  function updateDraftValue(key: ReaderCacheSettingKey, value: string) {
    const nextDraft = {
      ...draft,
      [key]: value,
    };

    setDraft(nextDraft);
    setErrorMessage(null);

    const nextValidation = validateReaderCacheSettingsDraft(nextDraft);

    if (nextValidation.settings) {
      void persistSettings(nextValidation.settings);
    }
  }

  function resetToDefault() {
    setDraft(toReaderCacheSettingsDraft(readerCacheSettingsDefaults));
    setErrorMessage(null);
    void persistSettings(readerCacheSettingsDefaults);
  }

  async function persistSettings(nextSettings: ReaderCacheSettings) {
    const requestId = ++saveRequestIdRef.current;
    setIsSaving(true);

    try {
      const savedSettings = await libraryGateway.updateReaderCacheSettings(nextSettings);

      if (saveRequestIdRef.current !== requestId) {
        return;
      }

      setDraft(toReaderCacheSettingsDraft(savedSettings));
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

  return {
    draft,
    errorMessage,
    errors: validation.errors,
    isLoading,
    isSaving,
    resetToDefault,
    updateDraftValue,
  };
}
