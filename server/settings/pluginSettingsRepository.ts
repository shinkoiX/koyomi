import {getDefaultPluginSettings, normalizePluginSettings} from '../pluginRegistry.js';
import {createLogger} from '../logger.js';
import type {PluginSettingsRecord} from '../types.js';
import {getAppSettingJson, upsertAppSettingJson} from './appSettingsStore.js';

const pluginSettingsKey = 'plugin_settings';
const pluginSettingsDefaults = getDefaultPluginSettings();
const pluginSettingsLogger = createLogger({component: 'pluginSettingsRepository'});

export function getPluginSettings() {
  const parsedValue = getAppSettingJson<Partial<Record<keyof PluginSettingsRecord, unknown>>>(pluginSettingsKey);

  if (!parsedValue) {
    return pluginSettingsDefaults;
  }

  return normalizePluginSettings({
    enabledPluginIds: Array.isArray(parsedValue.enabledPluginIds)
      ? parsedValue.enabledPluginIds.filter((pluginId): pluginId is string => typeof pluginId === 'string')
      : pluginSettingsDefaults.enabledPluginIds,
  });
}

export function updatePluginSettings(settings: PluginSettingsRecord) {
  const currentSettings = getPluginSettings();
  const normalizedSettings = normalizePluginSettings(settings);
  const currentEnabledPluginIds = new Set(currentSettings.enabledPluginIds);
  const nextEnabledPluginIds = new Set(normalizedSettings.enabledPluginIds);

  upsertAppSettingJson(pluginSettingsKey, normalizedSettings);

  pluginSettingsLogger.info(
    {
      disabledPluginIds: currentSettings.enabledPluginIds.filter((pluginId) => !nextEnabledPluginIds.has(pluginId)),
      enabledPluginCount: normalizedSettings.enabledPluginIds.length,
      enabledPluginIds: normalizedSettings.enabledPluginIds,
      newlyEnabledPluginIds: normalizedSettings.enabledPluginIds.filter((pluginId) => !currentEnabledPluginIds.has(pluginId)),
    },
    'Updated plugin settings',
  );

  return normalizedSettings;
}
