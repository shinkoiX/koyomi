import {useEffect, useRef, useState} from 'react';

import {
  normalizeSupportedReaderAppearanceMode,
  readerAppearanceSettingsDefaults,
  type ReaderAppearanceSettingKey,
  type ReaderAppearanceSettings,
} from '@/features/reader/config/appearanceSettings';
import {messages} from '@/i18n';
import {libraryGateway} from '@/services/library/libraryGateway';

export const readingSettingsGlobalTargetId = 'global';

export type ReadingSettingsTargetId = typeof readingSettingsGlobalTargetId | `shelf:${string}`;

export function toReadingSettingsShelfTargetId(shelfId: string): ReadingSettingsTargetId {
  return `shelf:${shelfId}`;
}

export function useReadingSettingsViewModel() {
  const [settings, setSettings] = useState<ReaderAppearanceSettings>(readerAppearanceSettingsDefaults);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [targetId, setTargetId] = useState<ReadingSettingsTargetId>(readingSettingsGlobalTargetId);
  const saveRequestIdRef = useRef(0);

  useEffect(() => {
    let isCancelled = false;

    async function loadSettings() {
      setIsLoading(true);

      try {
        const nextSettings = await loadTargetSettings(targetId);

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
  }, [targetId]);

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
    setErrorMessage(null);
    void resetTargetSettings();
  }

  function updateTargetId(nextTargetId: ReadingSettingsTargetId) {
    saveRequestIdRef.current += 1;
    setTargetId(nextTargetId);
    setErrorMessage(null);
  }

  async function persistSettings(nextSettings: ReaderAppearanceSettings) {
    const requestId = ++saveRequestIdRef.current;
    setIsSaving(true);

    try {
      const savedSettings = await updateTargetSettings(targetId, nextSettings);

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

  async function resetTargetSettings() {
    const requestId = ++saveRequestIdRef.current;
    setIsSaving(true);

    try {
      const nextSettings = await resetTarget(targetId);

      if (saveRequestIdRef.current !== requestId) {
        return;
      }

      setSettings(nextSettings);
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
    targetId,
    updateSetting,
    updateSettings,
    updateTargetId,
  };
}

async function loadTargetSettings(targetId: ReadingSettingsTargetId) {
  const globalSettings = await libraryGateway.getReaderAppearanceSettings();

  if (targetId === readingSettingsGlobalTargetId) {
    return globalSettings;
  }

  const shelfSettings = await libraryGateway.getShelfReaderAppearanceSettings(getShelfIdFromTargetId(targetId));

  return shelfSettings ?? globalSettings;
}

async function updateTargetSettings(targetId: ReadingSettingsTargetId, settings: ReaderAppearanceSettings) {
  if (targetId === readingSettingsGlobalTargetId) {
    return libraryGateway.updateReaderAppearanceSettings(settings);
  }

  return libraryGateway.updateShelfReaderAppearanceSettings(getShelfIdFromTargetId(targetId), settings);
}

async function resetTarget(targetId: ReadingSettingsTargetId) {
  if (targetId === readingSettingsGlobalTargetId) {
    return libraryGateway.updateReaderAppearanceSettings(readerAppearanceSettingsDefaults);
  }

  await libraryGateway.deleteShelfReaderAppearanceSettings(getShelfIdFromTargetId(targetId));

  return libraryGateway.getReaderAppearanceSettings();
}

function getShelfIdFromTargetId(targetId: ReadingSettingsTargetId) {
  return targetId.slice('shelf:'.length);
}
