import type {PluginDescriptor, PluginSettingsRecord} from './types.js';
import {localMetadataPlugin} from './plugins/localMetadata/localMetadataPlugin.js';
import {aiIsbnPlugin} from './plugins/aiIsbn/aiIsbnPlugin.js';
import {kakuyomuPlugin} from './plugins/kakuyomu/kakuyomuPlugin.js';
import {rakutenBooksPlugin} from './plugins/rakutenBooks/rakutenBooksPlugin.js';
import {syosetuPlugin} from './plugins/syosetu/syosetuPlugin.js';
import type {KoyomiPlugin} from './plugins/pluginContracts.js';

const pluginCatalog: KoyomiPlugin[] = [
  {
    builtIn: true,
    capabilities: [],
    category: 'file',
    description: 'Reads local EPUB files and extracts book metadata and chapters.',
    id: 'local-epub',
    locked: true,
    name: 'Local EPUB',
  },
  localMetadataPlugin,
  aiIsbnPlugin,
  kakuyomuPlugin,
  rakutenBooksPlugin,
  syosetuPlugin,
];

export const localMetadataReaders = pluginCatalog.flatMap((plugin) => plugin.localMetadata ?? []);

export function listPluginDescriptors(settings: PluginSettingsRecord): PluginDescriptor[] {
  const enabledPluginIds = normalizeEnabledPluginIds(settings.enabledPluginIds);

  return pluginCatalog.map((plugin) => ({
    builtIn: plugin.builtIn,
    capabilities: plugin.capabilities,
    category: plugin.category,
    config: plugin.config?.descriptor,
    configured: plugin.config?.getStatus().configured,
    description: plugin.description,
    enabled: enabledPluginIds.includes(plugin.id),
    id: plugin.id,
    locked: plugin.locked,
    name: plugin.name,
    trackingUrlLabel: plugin.subscriptionTracking?.urlLabel,
    trackingUrlPlaceholder: plugin.subscriptionTracking?.urlPlaceholder,
  }));
}

export function getPluginById(pluginId: string) {
  return pluginCatalog.find((plugin) => plugin.id === pluginId) ?? null;
}

export function listEnabledMetadataSourcePlugins(settings: PluginSettingsRecord) {
  const enabledPluginIds = normalizeEnabledPluginIds(settings.enabledPluginIds);

  return pluginCatalog.filter((plugin) => {
    return Boolean(
      plugin.metadataSource
      && enabledPluginIds.includes(plugin.id)
      && (!plugin.config || plugin.config.getStatus().configured),
    );
  });
}

export function getEnabledMetadataSourcePlugin(sourceId: string, settings: PluginSettingsRecord) {
  return listEnabledMetadataSourcePlugins(settings)
    .find((plugin) => plugin.metadataSource?.id === sourceId)
    ?.metadataSource ?? null;
}

export function getEnabledSubscriptionTrackingPlugin(pluginId: string, settings: PluginSettingsRecord) {
  const enabledPluginIds = normalizeEnabledPluginIds(settings.enabledPluginIds);
  const plugin = getPluginById(pluginId);

  if (!plugin?.subscriptionTracking || !enabledPluginIds.includes(plugin.id)) {
    return null;
  }

  return plugin.subscriptionTracking;
}

export function listSubscriptionTrackingPlugins(settings: PluginSettingsRecord) {
  const enabledPluginIds = normalizeEnabledPluginIds(settings.enabledPluginIds);

  return pluginCatalog.filter((plugin) => plugin.subscriptionTracking && enabledPluginIds.includes(plugin.id));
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
