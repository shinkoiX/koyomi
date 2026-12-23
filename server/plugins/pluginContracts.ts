import type {
  BookFileRecord,
  CatalogBookRecord,
  BookRecord,
  MetadataBookItemRecord,
  MetadataScrapeCandidateRecord,
  NotificationSeverity,
  PluginCapability,
  PluginCategory,
  PluginConfigDescriptor,
  PluginConfigStatusRecord,
  ShelfRecord,
  TrackingSettingsRecord,
  TrackingSubscriptionRecord,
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

export interface TrackingSubscriptionTarget {
  book: BookRecord | null;
  shelf: ShelfRecord;
  title: string;
  url: string;
}

export interface TrackingSubscriptionSource {
  externalId: string;
  externalUrl: string;
  title: string;
}

export interface TrackingUpdateCheckResult {
  localUpdatedAt: string;
  pendingEpisodeCount: number;
  remoteUpdatedAt: string;
  shouldDownload: boolean;
  title: string;
}

export interface TrackingDownloadProgress {
  downloadedEpisodeCount: number;
  totalEpisodeCount: number;
}

export type TrackingNotificationInput =
  | {
      kind: 'auto-registered';
      subscription: TrackingSubscriptionRecord;
    }
  | {
      jobId: string;
      kind: 'download-completed';
      outputPath: string;
      subscription: TrackingSubscriptionRecord;
    }
  | {
      downloadedEpisodeCount: number;
      jobId: string;
      kind: 'update-completed';
      outputPath: string;
      subscription: TrackingSubscriptionRecord;
    }
  | {
      error: string;
      jobId: string;
      kind: 'download-failed';
      subscription: TrackingSubscriptionRecord;
    }
  | {
      error: string;
      failureCount: number;
      kind: 'check-failed';
      subscription: TrackingSubscriptionRecord;
    };

export interface TrackingNotificationDescriptor {
  data?: Record<string, unknown>;
  message: string;
  relatedId?: string;
  severity: NotificationSeverity;
  title: string;
}

export interface SubscriptionTrackingPlugin {
  id: string;
  name: string;
  urlLabel?: string;
  urlPlaceholder?: string;
  add: (input: {shelf: ShelfRecord; url: string}) => Promise<TrackingSubscriptionSource>;
  checkForUpdate?: (input: {
    book: BookRecord | null;
    subscription: TrackingSubscriptionRecord;
  }) => Promise<TrackingUpdateCheckResult>;
  download?: (input: {
    onProgress: (progress: TrackingDownloadProgress) => void;
    settings: TrackingSettingsRecord;
    shelf: ShelfRecord;
    subscription: TrackingSubscriptionRecord;
  }) => Promise<{outputPath: string}>;
  update?: (input: {
    book: BookRecord | null;
    onProgress: (progress: TrackingDownloadProgress) => void;
    settings: TrackingSettingsRecord;
    shelf: ShelfRecord;
    subscription: TrackingSubscriptionRecord;
  }) => Promise<{outputPath: string}>;
  getSettings?: () => TrackingSettingsRecord;
  formatNotification?: (input: TrackingNotificationInput) => TrackingNotificationDescriptor | null;
  parseSettingsInput?: (body: unknown) => PluginParseResult<TrackingSettingsRecord>;
  resolveTarget: (input: TrackingSubscriptionTarget) => TrackingSubscriptionSource | null;
  updateSettings?: (input: TrackingSettingsRecord) => TrackingSettingsRecord;
  updateEnabled: (input: {enabled: boolean; subscription: TrackingSubscriptionRecord}) => TrackingSubscriptionRecord;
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
   * - local-metadata: parse shelf companions without filesystem access or network requests.
   * - configuration: expose /api/settings/plugins/:pluginId/config and render config fields.
   * - metadata-scrape: expose the plugin as a metadata source for batch refresh.
   * - metadata-candidates: enable candidate search and selected candidate apply.
   * - subscription-tracking: expose plugin-owned web serial tracking subscriptions.
   */
  capabilities: PluginCapability[];
  config?: PluginConfigurationHandler<any>;
  localMetadata?: {
    suffix: string;
    parse: (input: unknown) => import('../metadata/companionTypes.js').BookCompanion;
  };
  metadataSource?: MetadataSourcePlugin;
  subscriptionTracking?: SubscriptionTrackingPlugin;
}

export class InvalidPluginConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidPluginConfigError';
  }
}

export class InvalidSubscriptionTrackingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidSubscriptionTrackingError';
  }
}
