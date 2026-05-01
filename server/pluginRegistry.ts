import type {PluginDescriptor, PluginSettingsRecord} from './types.js';
import {getRakutenBooksConfigStatus, rakutenBooksPluginId} from './settings/pluginConfigRepository.js';

const pluginCatalog = [
  {
    builtIn: true,
    category: 'file',
    description: 'Reads local EPUB files and extracts book metadata and chapters.',
    id: 'local-epub',
    locked: true,
    name: 'Local EPUB',
  },
  {
    builtIn: false,
    category: 'metadata',
    description: 'Searches Rakuten Books and applies matched book metadata.',
    id: rakutenBooksPluginId,
    locked: false,
    name: 'Rakuten Books',
  },
] as const;

export function listPluginDescriptors(settings: PluginSettingsRecord): PluginDescriptor[] {
  const enabledPluginIds = normalizeEnabledPluginIds(settings.enabledPluginIds);

  return pluginCatalog.map((plugin) => ({
    ...plugin,
    configured: plugin.id === rakutenBooksPluginId ? getRakutenBooksConfigStatus().configured : undefined,
    enabled: enabledPluginIds.includes(plugin.id),
  }));
}

export function normalizePluginSettings(settings: PluginSettingsRecord): PluginSettingsRecord {
  return {
    enabledPluginIds: normalizeEnabledPluginIds(settings.enabledPluginIds),
  };
}

export function getDefaultPluginSettings(): PluginSettingsRecord {
  return {
    enabledPluginIds: pluginCatalog.filter((plugin) => plugin.locked).map((plugin) => plugin.id),
  };
}

function normalizeEnabledPluginIds(enabledPluginIds: unknown): string[] {
  const knownPluginIds = new Set<string>(pluginCatalog.map((plugin) => plugin.id));
  const lockedPluginIds = pluginCatalog.filter((plugin) => plugin.locked).map((plugin) => plugin.id);
  const uniqueEnabledPluginIds = new Set(
    Array.isArray(enabledPluginIds)
      ? enabledPluginIds.filter((pluginId): pluginId is string => (
        typeof pluginId === 'string' && knownPluginIds.has(pluginId)
      ))
      : [],
  );

  for (const pluginId of lockedPluginIds) {
    uniqueEnabledPluginIds.add(pluginId);
  }

  return pluginCatalog
    .map((plugin) => plugin.id)
    .filter((pluginId) => uniqueEnabledPluginIds.has(pluginId));
}
