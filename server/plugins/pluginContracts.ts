import type {
  BookFileRecord,
  CatalogBookRecord,
  MetadataBookItemRecord,
  MetadataScrapeCandidateRecord,
  PluginCapability,
  PluginCategory,
  PluginConfigDescriptor,
  PluginConfigStatusRecord,
  ShelfRecord,
} from '../types.js';

export type PluginParseResult<T> =
  | {success: true; data: T}
  | {success: false; error: string};

export interface PluginConfigurationHandler<TInput = unknown> {
  descriptor: PluginConfigDescriptor;
  getStatus: () => PluginConfigStatusRecord;
  parseInput: (body: unknown) => PluginParseResult<TInput>;
  update: (input: TInput) => PluginConfigStatusRecord;
}

export interface MetadataSourceScrapeInput {
  book: CatalogBookRecord;
  bookFile: BookFileRecord;
  fallbackTitle: string;
  previousMetadata: MetadataBookItemRecord['currentMetadata'];
  shelf: ShelfRecord;
}

export interface MetadataSourceCandidateSearchInput extends MetadataSourceScrapeInput {
  author: string;
  isbn: string;
  title: string;
}

export interface MetadataSourceMatch {
  confidence: number;
  externalId: string;
  externalUrl: string;
  metadata: MetadataBookItemRecord['currentMetadata'];
}

export interface MetadataSourcePlugin {
  id: string;
  name: string;
  getScrapeConcurrency?: () => number;
  scrape: (input: MetadataSourceScrapeInput) => Promise<MetadataSourceMatch | null>;
  searchCandidates?: (input: MetadataSourceCandidateSearchInput) => Promise<MetadataSourceMatch[]>;
  prepareCandidateMetadata?: (
    input: {
      candidate: MetadataScrapeCandidateRecord;
      previousMetadata: MetadataBookItemRecord['currentMetadata'];
    },
  ) => MetadataBookItemRecord['currentMetadata'];
}

export interface KoyomiPlugin {
  id: string;
  name: string;
  description: string;
  category: PluginCategory;
  builtIn: boolean;
  locked: boolean;
  /**
   * Capabilities tell the host which generic workflows this plugin joins.
   * - configuration: expose /api/settings/plugins/:pluginId/config and render config fields.
   * - metadata-scrape: expose the plugin as a metadata source for batch refresh.
   * - metadata-candidates: enable candidate search and selected candidate apply.
   */
  capabilities: PluginCapability[];
  config?: PluginConfigurationHandler<any>;
  metadataSource?: MetadataSourcePlugin;
}

export class InvalidPluginConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidPluginConfigError';
  }
}
