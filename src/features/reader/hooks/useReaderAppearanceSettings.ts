import {useEffect, useMemo, useState} from 'react';

import {
  mergeReaderAppearanceSettings,
  readerAppearanceSettingsDefaults,
  type ReaderAppearanceOverrides,
  type ReaderAppearanceSettingKey,
  type ReaderAppearanceSettings,
} from '@/features/reader/config/appearanceSettings';
import {
  clearBookReaderAppearanceOverrides,
  readBookReaderAppearanceOverrides,
  writeBookReaderAppearanceOverride,
} from '@/features/reader/models/readerAppearanceSettings';
import {libraryGateway} from '@/services/library/libraryGateway';

export function useReaderAppearanceSettings(bookId: string, enabled: boolean) {
  const [globalSettings, setGlobalSettings] = useState<ReaderAppearanceSettings>(readerAppearanceSettingsDefaults);
  const [bookOverrides, setBookOverrides] = useState<ReaderAppearanceOverrides>({});

  useEffect(() => {
    if (!enabled) {
      setGlobalSettings(readerAppearanceSettingsDefaults);
      setBookOverrides({});
      return;
    }

    let isCancelled = false;

    setBookOverrides(readBookReaderAppearanceOverrides(bookId));

    async function loadSettings() {
      try {
        const nextSettings = await libraryGateway.getReaderAppearanceSettings();

        if (!isCancelled) {
          setGlobalSettings(nextSettings);
        }
      } catch {
        if (!isCancelled) {
          setGlobalSettings(readerAppearanceSettingsDefaults);
        }
      }
    }

    void loadSettings();

    return () => {
      isCancelled = true;
    };
  }, [bookId, enabled]);

  const settings = useMemo(
    () => mergeReaderAppearanceSettings(globalSettings, bookOverrides),
    [bookOverrides, globalSettings],
  );

  function updateBookSetting<K extends ReaderAppearanceSettingKey>(key: K, value: ReaderAppearanceSettings[K]) {
    setBookOverrides(writeBookReaderAppearanceOverride(bookId, key, value));
  }

  function resetBookSettings() {
    clearBookReaderAppearanceOverrides(bookId);
    setBookOverrides({});
  }

  return {
    resetBookSettings,
    settings,
    updateBookSetting,
  };
}
