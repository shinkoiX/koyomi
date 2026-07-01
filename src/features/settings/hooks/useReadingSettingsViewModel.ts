import {useEffect, useRef, useState} from 'react';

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
import {messages} from '@/i18n';
import {libraryGateway} from '@/services/library/libraryGateway';

export const readingSettingsGlobalTargetId = 'global';

export type ReadingSettingsTargetId = typeof readingSettingsGlobalTargetId | `shelf:${string}`;

export function toReadingSettingsShelfTargetId(shelfId: string): ReadingSettingsTargetId {
  return `shelf:${shelfId}`;
}

export function useReadingSettingsViewModel() {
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
          loadTargetSettings(targetId),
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
      const savedSettings = await updateTargetSettings(targetId, nextSettings);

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
      const nextSettings = await resetTarget(targetId);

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
      const nextSettings = await resetMangaTarget(targetId);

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

async function loadMangaTargetSettings(targetId: ReadingSettingsTargetId) {
  const globalSettings = normalizeMangaReaderAppearanceSettings(
    await libraryGateway.getMangaReaderAppearanceSettings(),
  );

  if (targetId === readingSettingsGlobalTargetId) {
    return globalSettings;
  }

  const shelfSettings = await libraryGateway.getShelfMangaReaderAppearanceSettings(getShelfIdFromTargetId(targetId));

  return shelfSettings ? normalizeMangaReaderAppearanceSettings(shelfSettings) : globalSettings;
}

async function loadTargetSettings(targetId: ReadingSettingsTargetId) {
  const globalSettings = normalizeReaderAppearanceSettings(await libraryGateway.getReaderAppearanceSettings());

  if (targetId === readingSettingsGlobalTargetId) {
    return globalSettings;
  }

  const shelfSettings = await libraryGateway.getShelfReaderAppearanceSettings(getShelfIdFromTargetId(targetId));

  return shelfSettings ? normalizeReaderAppearanceSettings(shelfSettings) : globalSettings;
}

async function updateTargetSettings(targetId: ReadingSettingsTargetId, settings: ReaderAppearanceSettings) {
  if (targetId === readingSettingsGlobalTargetId) {
    return normalizeReaderAppearanceSettings(await libraryGateway.updateReaderAppearanceSettings(settings));
  }

  return normalizeReaderAppearanceSettings(
    await libraryGateway.updateShelfReaderAppearanceSettings(getShelfIdFromTargetId(targetId), settings),
  );
}

async function updateMangaTargetSettings(
  targetId: ReadingSettingsTargetId,
  settings: MangaReaderAppearanceSettings,
) {
  if (targetId === readingSettingsGlobalTargetId) {
    return normalizeMangaReaderAppearanceSettings(await libraryGateway.updateMangaReaderAppearanceSettings(settings));
  }

  return normalizeMangaReaderAppearanceSettings(
    await libraryGateway.updateShelfMangaReaderAppearanceSettings(getShelfIdFromTargetId(targetId), settings),
  );
}

async function resetTarget(targetId: ReadingSettingsTargetId) {
  if (targetId === readingSettingsGlobalTargetId) {
    return normalizeReaderAppearanceSettings(
      await libraryGateway.updateReaderAppearanceSettings(readerAppearanceSettingsDefaults),
    );
  }

  await libraryGateway.deleteShelfReaderAppearanceSettings(getShelfIdFromTargetId(targetId));

  return normalizeReaderAppearanceSettings(await libraryGateway.getReaderAppearanceSettings());
}

async function resetMangaTarget(targetId: ReadingSettingsTargetId) {
  if (targetId === readingSettingsGlobalTargetId) {
    return normalizeMangaReaderAppearanceSettings(
      await libraryGateway.updateMangaReaderAppearanceSettings(mangaReaderAppearanceSettingsDefaults),
    );
  }

  await libraryGateway.deleteShelfMangaReaderAppearanceSettings(getShelfIdFromTargetId(targetId));

  return normalizeMangaReaderAppearanceSettings(await libraryGateway.getMangaReaderAppearanceSettings());
}

function getShelfIdFromTargetId(targetId: ReadingSettingsTargetId) {
  return targetId.slice('shelf:'.length);
}
