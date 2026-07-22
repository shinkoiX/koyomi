import {useEffect, useRef, useState} from 'react';

import {useStandaloneDisplayMode} from '@/app/pwa/useStandaloneDisplayMode';
import {
  normalizeReaderAppearanceSettings,
  readerAppearanceSettingsDefaults,
  type ReaderAppearanceSettingKey,
  type ReaderAppearanceSettings,
} from '@/features/reader/config/appearanceSettings';
import {
  mangaReaderAppearanceSettingsDefaults,
  normalizeMangaReaderAppearanceSettings,
  type MangaReaderAppearanceSettingKey,
  type MangaReaderAppearanceSettings,
} from '@/features/reader/config/mangaAppearanceSettings';
import {
  loadMangaTargetSettings,
  loadReaderTargetSettings,
  readingSettingsGlobalTargetId,
  resetMangaTargetSettings as resetMangaSettingsTarget,
  resetReaderTargetSettings as resetReaderSettingsTarget,
  updateMangaTargetSettings,
  updateReaderTargetSettings,
  type ReadingSettingsTargetId,
} from '@/features/settings/models/readingSettingsTarget';
import {messages} from '@/i18n';

export function useReadingSettingsViewModel() {
  const isStandaloneDisplayMode = useStandaloneDisplayMode();
  const [settings, setSettings] = useState<ReaderAppearanceSettings>(readerAppearanceSettingsDefaults);
  const [mangaSettings, setMangaSettings] = useState<MangaReaderAppearanceSettings>(
    mangaReaderAppearanceSettingsDefaults,
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isMangaSaving, setIsMangaSaving] = useState(false);
  const [isReaderSaving, setIsReaderSaving] = useState(false);
  const [targetId, setTargetId] = useState<ReadingSettingsTargetId>(readingSettingsGlobalTargetId);
  const mangaSaveRequestIdRef = useRef(0);
  const readerSaveRequestIdRef = useRef(0);

  useEffect(() => {
    let isCancelled = false;

    async function loadSettings() {
      setIsLoading(true);

      try {
        const [nextSettings, nextMangaSettings] = await Promise.all([
          loadReaderTargetSettings(targetId),
          loadMangaTargetSettings(targetId),
        ]);

        if (isCancelled) {
          return;
        }

        setSettings(nextSettings);
        setMangaSettings(nextMangaSettings);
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
    const nextSettings = normalizeReaderAppearanceSettings({
      ...settings,
      [key]: value,
    });

    setSettings(nextSettings);
    setErrorMessage(null);
    void persistSettings(nextSettings);
  }

  function updateSettings(values: Partial<ReaderAppearanceSettings>) {
    const nextSettings = normalizeReaderAppearanceSettings({
      ...settings,
      ...values,
    });

    setSettings(nextSettings);
    setErrorMessage(null);
    void persistSettings(nextSettings);
  }

  function updateMangaSetting<K extends MangaReaderAppearanceSettingKey>(
    key: K,
    value: MangaReaderAppearanceSettings[K],
  ) {
    const nextSettings = normalizeMangaReaderAppearanceSettings({
      ...mangaSettings,
      [key]: value,
    });

    setMangaSettings(nextSettings);
    setErrorMessage(null);
    void persistMangaSettings(nextSettings);
  }

  function updateMangaSettings(values: Partial<MangaReaderAppearanceSettings>) {
    const nextSettings = normalizeMangaReaderAppearanceSettings({
      ...mangaSettings,
      ...values,
    });

    setMangaSettings(nextSettings);
    setErrorMessage(null);
    void persistMangaSettings(nextSettings);
  }

  function resetReaderToDefault() {
    setErrorMessage(null);
    void resetReaderTargetSettings();
  }

  function resetMangaToDefault() {
    setErrorMessage(null);
    void resetMangaTargetSettings();
  }

  function updateTargetId(nextTargetId: ReadingSettingsTargetId) {
    mangaSaveRequestIdRef.current += 1;
    readerSaveRequestIdRef.current += 1;
    setTargetId(nextTargetId);
    setErrorMessage(null);
  }

  async function persistSettings(nextSettings: ReaderAppearanceSettings) {
    const requestId = ++readerSaveRequestIdRef.current;
    setIsReaderSaving(true);

    try {
      const savedSettings = await updateReaderTargetSettings(targetId, nextSettings);

      if (readerSaveRequestIdRef.current !== requestId) {
        return;
      }

      setSettings(savedSettings);
      setErrorMessage(null);
    } catch (error) {
      if (readerSaveRequestIdRef.current !== requestId) {
        return;
      }

      setErrorMessage(error instanceof Error ? error.message : messages.settings.readingForm.saveFailed);
    } finally {
      if (readerSaveRequestIdRef.current === requestId) {
        setIsReaderSaving(false);
      }
    }
  }

  async function persistMangaSettings(nextSettings: MangaReaderAppearanceSettings) {
    const requestId = ++mangaSaveRequestIdRef.current;
    setIsMangaSaving(true);

    try {
      const savedSettings = await updateMangaTargetSettings(targetId, nextSettings);

      if (mangaSaveRequestIdRef.current !== requestId) {
        return;
      }

      setMangaSettings(savedSettings);
      setErrorMessage(null);
    } catch (error) {
      if (mangaSaveRequestIdRef.current !== requestId) {
        return;
      }

      setErrorMessage(error instanceof Error ? error.message : messages.settings.readingForm.saveFailed);
    } finally {
      if (mangaSaveRequestIdRef.current === requestId) {
        setIsMangaSaving(false);
      }
    }
  }

  async function resetReaderTargetSettings() {
    const requestId = ++readerSaveRequestIdRef.current;
    setIsReaderSaving(true);

    try {
      const nextSettings = await resetReaderSettingsTarget(targetId);

      if (readerSaveRequestIdRef.current !== requestId) {
        return;
      }

      setSettings(nextSettings);
      setErrorMessage(null);
    } catch (error) {
      if (readerSaveRequestIdRef.current !== requestId) {
        return;
      }

      setErrorMessage(error instanceof Error ? error.message : messages.settings.readingForm.saveFailed);
    } finally {
      if (readerSaveRequestIdRef.current === requestId) {
        setIsReaderSaving(false);
      }
    }
  }

  async function resetMangaTargetSettings() {
    const requestId = ++mangaSaveRequestIdRef.current;
    setIsMangaSaving(true);

    try {
      const nextSettings = await resetMangaSettingsTarget(targetId);

      if (mangaSaveRequestIdRef.current !== requestId) {
        return;
      }

      setMangaSettings(nextSettings);
      setErrorMessage(null);
    } catch (error) {
      if (mangaSaveRequestIdRef.current !== requestId) {
        return;
      }

      setErrorMessage(error instanceof Error ? error.message : messages.settings.readingForm.saveFailed);
    } finally {
      if (mangaSaveRequestIdRef.current === requestId) {
        setIsMangaSaving(false);
      }
    }
  }

  return {
    errorMessage,
    isLoading,
    isSaving: isReaderSaving || isMangaSaving,
    showDoubleClickFullscreenSetting: !isStandaloneDisplayMode,
    mangaSettings,
    resetMangaToDefault,
    resetReaderToDefault,
    settings,
    targetId,
    updateMangaSetting,
    updateMangaSettings,
    updateSetting,
    updateSettings,
    updateTargetId,
  };
}

export type ReadingSettingsViewModel = ReturnType<typeof useReadingSettingsViewModel>;
