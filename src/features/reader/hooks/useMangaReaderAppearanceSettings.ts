import {useEffect, useMemo, useRef, useState} from 'react';

import {
  mangaReaderAppearanceSettingsDefaults,
  mergeMangaReaderAppearanceSettings,
  normalizeMangaReaderAppearanceSettings,
  type MangaReaderAppearanceOverrides,
  type MangaReaderAppearanceSettingKey,
  type MangaReaderAppearanceSettings,
} from '@/features/reader/config/mangaAppearanceSettings';
import type {ReaderAppearanceScope} from '@/features/reader/models/readerAppearanceSettings';
import {
  clearBookMangaReaderAppearanceOverride,
  clearBookMangaReaderAppearanceOverrides,
  readBookMangaReaderAppearanceOverrides,
  writeBookMangaReaderAppearanceOverride,
} from '@/features/reader/models/mangaReaderAppearanceSettings';
import {libraryGateway} from '@/services/library/libraryGateway';

export interface MangaReaderAppearanceScopeResetItem {
  scope: 'book' | 'shelf';
  settingKeys: MangaReaderAppearanceSettingKey[];
}

export interface MangaReaderAppearanceScopeResetSummary {
  targetScope: ReaderAppearanceScope;
  items: MangaReaderAppearanceScopeResetItem[];
}

export function useMangaReaderAppearanceSettings(bookId: string, shelfId: string | null, enabled: boolean) {
  const settingsKey = `${bookId}:${shelfId ?? ''}`;
  const [globalSettings, setGlobalSettings] = useState<MangaReaderAppearanceSettings>(
    mangaReaderAppearanceSettingsDefaults,
  );
  const [readySettingsKey, setReadySettingsKey] = useState<string | null>(null);
  const [shelfSettings, setShelfSettings] = useState<MangaReaderAppearanceSettings | null>(null);
  const [bookOverrides, setBookOverrides] = useState<MangaReaderAppearanceOverrides>({});
  const [scope, setScope] = useState<ReaderAppearanceScope>('global');
  const globalSettingsRef = useRef(globalSettings);
  const shelfSettingsRef = useRef(shelfSettings);
  const bookOverridesRef = useRef(bookOverrides);

  useEffect(() => {
    if (!enabled) {
      applyGlobalSettings(mangaReaderAppearanceSettingsDefaults);
      applyShelfSettings(null);
      applyBookOverrides({});
      setReadySettingsKey(null);
      return;
    }

    let isCancelled = false;

    setReadySettingsKey(null);
    applyBookOverrides(readBookMangaReaderAppearanceOverrides(bookId));

    async function loadSettings() {
      try {
        const [nextGlobalSettings, nextShelfSettings] = await Promise.all([
          libraryGateway.getMangaReaderAppearanceSettings(),
          shelfId ? libraryGateway.getShelfMangaReaderAppearanceSettings(shelfId) : Promise.resolve(null),
        ]);

        if (!isCancelled) {
          applyGlobalSettings(nextGlobalSettings);
          applyShelfSettings(nextShelfSettings);
        }
      } catch {
        if (!isCancelled) {
          applyGlobalSettings(mangaReaderAppearanceSettingsDefaults);
          applyShelfSettings(null);
        }
      } finally {
        if (!isCancelled) {
          setReadySettingsKey(settingsKey);
        }
      }
    }

    void loadSettings();

    return () => {
      isCancelled = true;
    };
  }, [bookId, enabled, settingsKey, shelfId]);

  const effectiveBaseSettings = shelfSettings ?? globalSettings;
  const settings = useMemo(
    () => mergeMangaReaderAppearanceSettings(effectiveBaseSettings, bookOverrides),
    [bookOverrides, effectiveBaseSettings],
  );
  const editorSettings = useMemo(
    () => getMangaReaderAppearanceEditorSettings(scope, globalSettings, shelfSettings, settings),
    [globalSettings, scope, settings, shelfSettings],
  );

  function updateScope(nextScope: ReaderAppearanceScope) {
    if (nextScope === 'shelf' || nextScope === 'global') {
      clearBookMangaReaderAppearanceOverrides(bookId);
      applyBookOverrides({});
    }

    if (nextScope === 'global' && shelfId && shelfSettingsRef.current) {
      applyShelfSettings(null);
      void libraryGateway.deleteShelfMangaReaderAppearanceSettings(shelfId);
    }

    setScope(nextScope);
  }

  function updateSetting<K extends MangaReaderAppearanceSettingKey>(
    key: K,
    value: MangaReaderAppearanceSettings[K],
  ) {
    if (scope === 'global') {
      const nextSettings = normalizeMangaReaderAppearanceSettings({
        ...globalSettingsRef.current,
        [key]: value,
      });

      applyBookOverrides(clearBookMangaReaderAppearanceOverride(bookId, key));
      applyGlobalSettings(nextSettings);
      void libraryGateway.updateMangaReaderAppearanceSettings(nextSettings);
      return;
    }

    if (scope === 'shelf' && shelfId) {
      const nextSettings = normalizeMangaReaderAppearanceSettings({
        ...(shelfSettingsRef.current ?? globalSettingsRef.current),
        [key]: value,
      });

      applyBookOverrides(clearBookMangaReaderAppearanceOverride(bookId, key));
      applyShelfSettings(nextSettings);
      void libraryGateway.updateShelfMangaReaderAppearanceSettings(shelfId, nextSettings);
      return;
    }

    applyBookOverrides(writeBookMangaReaderAppearanceOverride(bookId, key, value));
  }

  function resetSettings() {
    if (scope === 'global') {
      applyGlobalSettings(mangaReaderAppearanceSettingsDefaults);
      void libraryGateway.updateMangaReaderAppearanceSettings(mangaReaderAppearanceSettingsDefaults);
      return;
    }

    if (scope === 'shelf' && shelfId) {
      applyShelfSettings(null);
      void libraryGateway.deleteShelfMangaReaderAppearanceSettings(shelfId);
      return;
    }

    clearBookMangaReaderAppearanceOverrides(bookId);
    applyBookOverrides({});
  }

  function getNextEffectiveSettings<K extends MangaReaderAppearanceSettingKey>(
    key: K,
    value: MangaReaderAppearanceSettings[K],
  ) {
    if (scope === 'global') {
      const nextGlobalSettings = normalizeMangaReaderAppearanceSettings({
        ...globalSettingsRef.current,
        [key]: value,
      });

      return mergeMangaReaderAppearanceSettings(
        shelfSettingsRef.current ?? nextGlobalSettings,
        getMangaReaderAppearanceOverridesWithoutKey(bookOverridesRef.current, key),
      );
    }

    if (scope === 'shelf' && shelfId) {
      const nextShelfSettings = normalizeMangaReaderAppearanceSettings({
        ...(shelfSettingsRef.current ?? globalSettingsRef.current),
        [key]: value,
      });

      return mergeMangaReaderAppearanceSettings(
        nextShelfSettings,
        getMangaReaderAppearanceOverridesWithoutKey(bookOverridesRef.current, key),
      );
    }

    const nextBookOverrides = {
      ...bookOverridesRef.current,
      [key]: value,
    };

    return mergeMangaReaderAppearanceSettings(getEffectiveBaseSettings(), nextBookOverrides);
  }

  function getNextEffectiveSettingsAfterReset() {
    if (scope === 'global') {
      return mergeMangaReaderAppearanceSettings(
        shelfSettingsRef.current ?? mangaReaderAppearanceSettingsDefaults,
        bookOverridesRef.current,
      );
    }

    if (scope === 'shelf') {
      return mergeMangaReaderAppearanceSettings(globalSettingsRef.current, bookOverridesRef.current);
    }

    return getEffectiveBaseSettings();
  }

  function getScopeResetSummary(nextScope: ReaderAppearanceScope): MangaReaderAppearanceScopeResetSummary | null {
    const items: MangaReaderAppearanceScopeResetItem[] = [];

    if (nextScope === 'shelf' || nextScope === 'global') {
      const bookSettingKeys = Object.keys(bookOverridesRef.current) as MangaReaderAppearanceSettingKey[];

      if (bookSettingKeys.length > 0) {
        items.push({
          scope: 'book',
          settingKeys: bookSettingKeys,
        });
      }
    }

    if (nextScope === 'global' && shelfSettingsRef.current) {
      items.push({
        scope: 'shelf',
        settingKeys: getDifferentMangaReaderAppearanceSettingKeys(
          shelfSettingsRef.current,
          globalSettingsRef.current,
        ),
      });
    }

    return items.length > 0
      ? {
        items,
        targetScope: nextScope,
      }
      : null;
  }

  function getNextEffectiveSettingsAfterScopeChange(nextScope: ReaderAppearanceScope) {
    const nextBookOverrides = nextScope === 'shelf' || nextScope === 'global'
      ? {}
      : bookOverridesRef.current;
    const nextShelfSettings = nextScope === 'global'
      ? null
      : shelfSettingsRef.current;

    return mergeMangaReaderAppearanceSettings(nextShelfSettings ?? globalSettingsRef.current, nextBookOverrides);
  }

  function applyGlobalSettings(nextSettings: MangaReaderAppearanceSettings) {
    const normalizedSettings = normalizeMangaReaderAppearanceSettings(nextSettings);

    globalSettingsRef.current = normalizedSettings;
    setGlobalSettings(normalizedSettings);
  }

  function applyShelfSettings(nextSettings: MangaReaderAppearanceSettings | null) {
    const normalizedSettings = nextSettings ? normalizeMangaReaderAppearanceSettings(nextSettings) : null;

    shelfSettingsRef.current = normalizedSettings;
    setShelfSettings(normalizedSettings);
    syncScope(bookOverridesRef.current, normalizedSettings);
  }

  function applyBookOverrides(nextOverrides: MangaReaderAppearanceOverrides) {
    bookOverridesRef.current = nextOverrides;
    setBookOverrides(nextOverrides);
    syncScope(nextOverrides, shelfSettingsRef.current);
  }

  function getEffectiveBaseSettings() {
    return shelfSettingsRef.current ?? globalSettingsRef.current;
  }

  function syncScope(
    nextBookOverrides: MangaReaderAppearanceOverrides,
    nextShelfSettings: MangaReaderAppearanceSettings | null,
  ) {
    setScope(getEffectiveMangaReaderAppearanceScope(nextBookOverrides, nextShelfSettings));
  }

  return {
    editorSettings,
    getNextEffectiveSettingsAfterScopeChange,
    getNextEffectiveSettings,
    getNextEffectiveSettingsAfterReset,
    getScopeResetSummary,
    isReady: !enabled || readySettingsKey === settingsKey,
    resetSettings,
    scope,
    settings,
    updateScope,
    updateSetting,
  };
}

function getDifferentMangaReaderAppearanceSettingKeys(
  left: MangaReaderAppearanceSettings,
  right: MangaReaderAppearanceSettings,
) {
  return (Object.keys(mangaReaderAppearanceSettingsDefaults) as MangaReaderAppearanceSettingKey[])
    .filter((key) => left[key] !== right[key]);
}

function getEffectiveMangaReaderAppearanceScope(
  bookOverrides: MangaReaderAppearanceOverrides,
  shelfSettings: MangaReaderAppearanceSettings | null,
): ReaderAppearanceScope {
  if (Object.keys(bookOverrides).length > 0) {
    return 'book';
  }

  return shelfSettings ? 'shelf' : 'global';
}

function getMangaReaderAppearanceOverridesWithoutKey<K extends MangaReaderAppearanceSettingKey>(
  overrides: MangaReaderAppearanceOverrides,
  key: K,
) {
  const nextOverrides = {
    ...overrides,
  };

  delete nextOverrides[key];

  return nextOverrides;
}

function getMangaReaderAppearanceEditorSettings(
  scope: ReaderAppearanceScope,
  globalSettings: MangaReaderAppearanceSettings,
  shelfSettings: MangaReaderAppearanceSettings | null,
  effectiveSettings: MangaReaderAppearanceSettings,
) {
  if (scope === 'global') {
    return globalSettings;
  }

  if (scope === 'shelf') {
    return shelfSettings ?? globalSettings;
  }

  return effectiveSettings;
}
