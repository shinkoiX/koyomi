import {useEffect, useRef, useState} from 'react';

import {
  normalizeSupportedReaderAppearanceMode,
  readerAppearanceSettingsDefaults,
  type ReaderAppearanceSettingKey,
  type ReaderAppearanceSettings,
} from '@/features/reader/config/appearanceSettings';
import {messages} from '@/i18n';
import {libraryGateway} from '@/services/library/libraryGateway';

export function useReadingSettingsViewModel() {
  const [settings, setSettings] = useState<ReaderAppearanceSettings>(readerAppearanceSettingsDefaults);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const saveRequestIdRef = useRef(0);

  useEffect(() => {
    let isCancelled = false;

    async function loadSettings() {
      setIsLoading(true);

      try {
        const nextSettings = await libraryGateway.getReaderAppearanceSettings();

        if (isCancelled) {
          return;
        }

        setSettings(nextSettings);
        setErrorMessage(null);
      } catch (error) {
        if (isCancelled) {
          return;
        }

        setErrorMessage(error instanceof Error ? error.message : messages.settings.readingForm.loadFailed);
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

  function updateSetting<K extends ReaderAppearanceSettingKey>(key: K, value: ReaderAppearanceSettings[K]) {
    const nextSettings = normalizeSupportedReaderAppearanceMode({
      ...settings,
      [key]: value,
    });

    setSettings(nextSettings);
    setErrorMessage(null);
    void persistSettings(nextSettings);
  }

  function updateSettings(values: Partial<ReaderAppearanceSettings>) {
    const nextSettings = normalizeSupportedReaderAppearanceMode({
      ...settings,
      ...values,
    });

    setSettings(nextSettings);
    setErrorMessage(null);
    void persistSettings(nextSettings);
  }

  function resetToDefault() {
    setSettings(readerAppearanceSettingsDefaults);
    setErrorMessage(null);
    void persistSettings(readerAppearanceSettingsDefaults);
  }

  async function persistSettings(nextSettings: ReaderAppearanceSettings) {
    const requestId = ++saveRequestIdRef.current;
    setIsSaving(true);

    try {
      const savedSettings = await libraryGateway.updateReaderAppearanceSettings(nextSettings);

      if (saveRequestIdRef.current !== requestId) {
        return;
      }

      setSettings(savedSettings);
      setErrorMessage(null);
    } catch (error) {
      if (saveRequestIdRef.current !== requestId) {
        return;
      }

      setErrorMessage(error instanceof Error ? error.message : messages.settings.readingForm.saveFailed);
    } finally {
      if (saveRequestIdRef.current === requestId) {
        setIsSaving(false);
      }
    }
  }

  return {
    errorMessage,
    isLoading,
    isSaving,
    resetToDefault,
    settings,
    updateSetting,
    updateSettings,
  };
}
