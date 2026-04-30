import type {PluginDescriptor, PluginSettingsRecord} from './types.js';

const pluginCatalog = [
  {
    builtIn: true,
    category: 'file',
    description: 'Reads local EPUB files and extracts book metadata and chapters.',
    id: 'local-epub',
    locked: true,
    name: 'Local EPUB',
  },
] as const;

export function listPluginDescriptors(settings: PluginSettingsRecord): PluginDescriptor[] {
  const enabledPluginIds = normalizeEnabledPluginIds(settings.enabledPluginIds);

  return pluginCatalog.map((plugin) => ({
    ...plugin,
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
