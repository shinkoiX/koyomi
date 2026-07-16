import {
  getEnabledMetadataSourcePlugin,
  listEnabledMetadataSourcePlugins,
} from '../pluginRegistry.js';
import {getPluginSettings} from '../settings/pluginSettingsRepository.js';
import type {MetadataScrapeSourceId, MetadataScrapeSourceRecord} from '../types.js';

export const fileMetadataSourceId = 'file-metadata';

export function listMetadataScrapeSources(): MetadataScrapeSourceRecord[] {
  const pluginSettings = getPluginSettings();

  return [
    {id: fileMetadataSourceId, name: 'File metadata', supportsCandidates: false},
    ...listEnabledMetadataSourcePlugins(pluginSettings).flatMap((plugin) => {
      const source = plugin.metadataSource;

      return source
        ? [{
            id: source.id,
            name: source.name,
            supportsCandidates: typeof source.searchCandidates === 'function',
          }]
        : [];
    }),
  ];
}

export function getMetadataSourcePluginOrThrow(sourceId: MetadataScrapeSourceId) {
  const source = getEnabledMetadataSourcePlugin(sourceId, getPluginSettings());

  if (!source) {
    throw new UnsupportedMetadataScrapeSourceError(sourceId);
  }

  return source;
}

export class UnsupportedMetadataScrapeSourceError extends Error {
  constructor(sourceId: string) {
    super(`Metadata source is not supported: ${sourceId}`);
    this.name = 'UnsupportedMetadataScrapeSourceError';
  }
}
