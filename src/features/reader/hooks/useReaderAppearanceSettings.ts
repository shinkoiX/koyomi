import {useEffect, useMemo, useRef, useState} from 'react';

import {
  mergeReaderAppearanceSettings,
  normalizeReaderAppearanceSettings,
  normalizeSupportedReaderAppearanceMode,
  readerAppearanceSettingsDefaults,
  type ReaderAppearanceOverrides,
  type ReaderAppearanceSettingKey,
  type ReaderAppearanceSettings,
} from '@/features/reader/config/appearanceSettings';
import {
  clearBookReaderAppearanceOverride,
  clearBookReaderAppearanceOverrides,
  readBookReaderAppearanceOverrides,
  writeBookReaderAppearanceOverride,
  type ReaderAppearanceScope,
} from '@/features/reader/models/readerAppearanceSettings';
import {libraryGateway} from '@/services/library/libraryGateway';

export interface ReaderAppearanceScopeResetItem {
  scope: 'book' | 'shelf';
  settingKeys: ReaderAppearanceSettingKey[];
}

export interface ReaderAppearanceScopeResetSummary {
  targetScope: ReaderAppearanceScope;
  items: ReaderAppearanceScopeResetItem[];
}

export function useReaderAppearanceSettings(
  bookId: string,
  shelfId: string | null,
  enabled: boolean,
  globalOnly = false,
) {
  const settingsKey = `${bookId}:${shelfId ?? ''}`;
  const [globalSettings, setGlobalSettings] = useState<ReaderAppearanceSettings>(readerAppearanceSettingsDefaults);
  const [readySettingsKey, setReadySettingsKey] = useState<string | null>(null);
  const [shelfSettings, setShelfSettings] = useState<ReaderAppearanceSettings | null>(null);
  const [bookOverrides, setBookOverrides] = useState<ReaderAppearanceOverrides>({});
  const [scope, setScope] = useState<ReaderAppearanceScope>('global');
  const globalSettingsRef = useRef(globalSettings);
  const shelfSettingsRef = useRef(shelfSettings);
  const bookOverridesRef = useRef(bookOverrides);

  useEffect(() => {
    if (!enabled) {
      applyGlobalSettings(readerAppearanceSettingsDefaults);
      applyShelfSettings(null);
      applyBookOverrides({});
      setReadySettingsKey(null);
      return;
    }

    let isCancelled = false;

    setReadySettingsKey(null);
    applyBookOverrides(globalOnly ? {} : readBookReaderAppearanceOverrides(bookId));

    if (globalOnly) {
      setScope('global');
    }

    async function loadSettings() {
      try {
        const [nextGlobalSettings, nextShelfSettings] = await Promise.all([
          libraryGateway.getReaderAppearanceSettings(),
          shelfId ? libraryGateway.getShelfReaderAppearanceSettings(shelfId) : Promise.resolve(null),
        ]);

        if (!isCancelled) {
          applyGlobalSettings(nextGlobalSettings);
          applyShelfSettings(nextShelfSettings);
        }
      } catch {
        if (!isCancelled) {
          applyGlobalSettings(readerAppearanceSettingsDefaults);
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
  }, [bookId, enabled, globalOnly, settingsKey, shelfId]);

  const effectiveBaseSettings = shelfSettings ?? globalSettings;
  const settings = useMemo(
    () => mergeReaderAppearanceSettings(effectiveBaseSettings, bookOverrides),
    [bookOverrides, effectiveBaseSettings],
  );
  const editorSettings = useMemo(
    () => getReaderAppearanceEditorSettings(scope, globalSettings, shelfSettings, settings),
    [globalSettings, scope, settings, shelfSettings],
  );

  function updateBookSetting<K extends ReaderAppearanceSettingKey>(key: K, value: ReaderAppearanceSettings[K]) {
    applyBookOverrides(writeBookReaderAppearanceOverride(bookId, key, value));
  }

  function resetBookSettings() {
    clearBookReaderAppearanceOverrides(bookId);
    applyBookOverrides({});
  }

  function updateScope(nextScope: ReaderAppearanceScope) {
    if (globalOnly) {
      setScope('global');
      return;
    }

    if (nextScope === 'shelf' || nextScope === 'global') {
      clearBookReaderAppearanceOverrides(bookId);
      applyBookOverrides({});
    }

    if (nextScope === 'global' && shelfId && shelfSettingsRef.current) {
      applyShelfSettings(null);
      void libraryGateway.deleteShelfReaderAppearanceSettings(shelfId);
    }

    setScope(nextScope);
  }

  function updateSetting<K extends ReaderAppearanceSettingKey>(key: K, value: ReaderAppearanceSettings[K]) {
    if (globalOnly || scope === 'global') {
      const nextSettings = normalizeSupportedReaderAppearanceMode({
        ...globalSettingsRef.current,
        [key]: value,
      });

      if (!globalOnly) {
        applyBookOverrides(clearBookReaderAppearanceOverride(bookId, key));
      }
      applyGlobalSettings(nextSettings);
      void libraryGateway.updateReaderAppearanceSettings(nextSettings);
      return;
    }

    if (scope === 'shelf' && shelfId) {
      const nextSettings = normalizeSupportedReaderAppearanceMode({
        ...(shelfSettingsRef.current ?? globalSettingsRef.current),
        [key]: value,
      });

      applyBookOverrides(clearBookReaderAppearanceOverride(bookId, key));
      applyShelfSettings(nextSettings);
      void libraryGateway.updateShelfReaderAppearanceSettings(shelfId, nextSettings);
      return;
    }

    updateBookSetting(key, value);
  }

  function resetSettings() {
    if (globalOnly || scope === 'global') {
      applyGlobalSettings(readerAppearanceSettingsDefaults);
      void libraryGateway.updateReaderAppearanceSettings(readerAppearanceSettingsDefaults);
      return;
    }

    if (scope === 'shelf' && shelfId) {
      applyShelfSettings(null);
      void libraryGateway.deleteShelfReaderAppearanceSettings(shelfId);
      return;
    }

    resetBookSettings();
  }

  function getNextEffectiveSettings<K extends ReaderAppearanceSettingKey>(
    key: K,
    value: ReaderAppearanceSettings[K],
  ) {
    if (scope === 'global') {
      const nextGlobalSettings = normalizeSupportedReaderAppearanceMode({
        ...globalSettingsRef.current,
        [key]: value,
      });

      return mergeReaderAppearanceSettings(
        shelfSettingsRef.current ?? nextGlobalSettings,
        getReaderAppearanceOverridesWithoutKey(bookOverridesRef.current, key),
      );
    }

    if (scope === 'shelf' && shelfId) {
      const nextShelfSettings = normalizeSupportedReaderAppearanceMode({
        ...(shelfSettingsRef.current ?? globalSettingsRef.current),
        [key]: value,
      });

      return mergeReaderAppearanceSettings(
        nextShelfSettings,
        getReaderAppearanceOverridesWithoutKey(bookOverridesRef.current, key),
      );
    }

    const nextBookOverrides = {
      ...bookOverridesRef.current,
      [key]: value,
    };

    return mergeReaderAppearanceSettings(getEffectiveBaseSettings(), nextBookOverrides);
  }

  function getNextEffectiveSettingsAfterReset() {
    if (scope === 'global') {
      return mergeReaderAppearanceSettings(
        shelfSettingsRef.current ?? readerAppearanceSettingsDefaults,
        bookOverridesRef.current,
      );
    }

    if (scope === 'shelf') {
      return mergeReaderAppearanceSettings(globalSettingsRef.current, bookOverridesRef.current);
    }

    return getEffectiveBaseSettings();
  }

  function getScopeResetSummary(nextScope: ReaderAppearanceScope): ReaderAppearanceScopeResetSummary | null {
    const items: ReaderAppearanceScopeResetItem[] = [];

    if (nextScope === 'shelf' || nextScope === 'global') {
      const bookSettingKeys = Object.keys(bookOverridesRef.current) as ReaderAppearanceSettingKey[];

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
        settingKeys: getDifferentReaderAppearanceSettingKeys(shelfSettingsRef.current, globalSettingsRef.current),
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

    return mergeReaderAppearanceSettings(nextShelfSettings ?? globalSettingsRef.current, nextBookOverrides);
  }

  function applyGlobalSettings(nextSettings: ReaderAppearanceSettings) {
    const normalizedSettings = normalizeReaderAppearanceSettings(nextSettings);

    globalSettingsRef.current = normalizedSettings;
    setGlobalSettings(normalizedSettings);
  }

  function applyShelfSettings(nextSettings: ReaderAppearanceSettings | null) {
    const normalizedSettings = nextSettings ? normalizeReaderAppearanceSettings(nextSettings) : null;

    shelfSettingsRef.current = normalizedSettings;
    setShelfSettings(normalizedSettings);
    syncScope(bookOverridesRef.current, normalizedSettings);
  }

  function applyBookOverrides(nextOverrides: ReaderAppearanceOverrides) {
    bookOverridesRef.current = nextOverrides;
    setBookOverrides(nextOverrides);
    syncScope(nextOverrides, shelfSettingsRef.current);
  }

  function getEffectiveBaseSettings() {
    return shelfSettingsRef.current ?? globalSettingsRef.current;
  }

  function syncScope(
    nextBookOverrides: ReaderAppearanceOverrides,
    nextShelfSettings: ReaderAppearanceSettings | null,
  ) {
    setScope(getEffectiveReaderAppearanceScope(nextBookOverrides, nextShelfSettings));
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

function getDifferentReaderAppearanceSettingKeys(
  left: ReaderAppearanceSettings,
  right: ReaderAppearanceSettings,
) {
  return (Object.keys(readerAppearanceSettingsDefaults) as ReaderAppearanceSettingKey[])
    .filter((key) => !isMatchingReaderAppearanceSettingValue(left[key], right[key]));
}

function isMatchingReaderAppearanceSettingValue(left: unknown, right: unknown) {
  return typeof left === 'object' && left !== null
    ? JSON.stringify(left) === JSON.stringify(right)
    : left === right;
}

function getEffectiveReaderAppearanceScope(
  bookOverrides: ReaderAppearanceOverrides,
  shelfSettings: ReaderAppearanceSettings | null,
): ReaderAppearanceScope {
  if (Object.keys(bookOverrides).length > 0) {
    return 'book';
  }

  return shelfSettings ? 'shelf' : 'global';
}

function getReaderAppearanceOverridesWithoutKey<K extends ReaderAppearanceSettingKey>(
  overrides: ReaderAppearanceOverrides,
  key: K,
) {
  const nextOverrides = {
    ...overrides,
  };

  delete nextOverrides[key];

  return nextOverrides;
}

function getReaderAppearanceEditorSettings(
  scope: ReaderAppearanceScope,
  globalSettings: ReaderAppearanceSettings,
  shelfSettings: ReaderAppearanceSettings | null,
  effectiveSettings: ReaderAppearanceSettings,
) {
  if (scope === 'global') {
    return globalSettings;
  }

  if (scope === 'shelf') {
    return shelfSettings ?? globalSettings;
  }

  return effectiveSettings;
}
