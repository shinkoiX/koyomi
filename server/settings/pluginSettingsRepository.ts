import {getDefaultPluginSettings, normalizePluginSettings} from '../pluginRegistry.js';
import type {PluginSettingsRecord} from '../types.js';
import {getAppSettingJson, upsertAppSettingJson} from './appSettingsStore.js';

const pluginSettingsKey = 'plugin_settings';
const pluginSettingsDefaults = getDefaultPluginSettings();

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
  const normalizedSettings = normalizePluginSettings(settings);

  upsertAppSettingJson(pluginSettingsKey, normalizedSettings);

  return normalizedSettings;
}
