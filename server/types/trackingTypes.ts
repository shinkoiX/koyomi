import type {ShelfRecord} from './shelfTypes.js';

export type TrackingUpdateStatus = 'never' | 'checked' | 'update-found' | 'download-started' | 'error';

export interface TrackingSubscriptionRecord {
  id: string;
  pluginId: string;
  externalId: string;
  externalUrl: string;
  title: string;
  shelfId: string;
  shelfName: string;
  bookId: string | null;
  bookTitle: string | null;
  enabled: boolean;
  lastCheckedAt: string;
  lastDownloadJobId: string;
  lastUpdateError: string;
  lastUpdateStatus: TrackingUpdateStatus;
  localUpdatedAt: string;
  pendingEpisodeCount: number;
  remoteUpdatedAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface TrackingSubscriptionsPayload {
  subscriptions: TrackingSubscriptionRecord[];
  shelves: ShelfRecord[];
}

export interface TrackingSettingsRecord {
  downloadConcurrency: number;
  downloadIntervalMs: number;
  updateIntervalMinutes: number;
}

export interface CreateTrackingSubscriptionInput {
  shelfId: string;
  url: string;
}

export interface UpdateTrackingSubscriptionInput {
  enabled: boolean;
}

export type TrackingDownloadJobStatus = 'pending' | 'running' | 'completed' | 'error';

export interface TrackingDownloadJobRecord {
  id: string;
  pluginId: string;
  subscriptionId: string;
  status: TrackingDownloadJobStatus;
  error: string;
  outputPath: string;
  downloadedEpisodeCount: number;
  totalEpisodeCount: number;
  createdAt: string;
  updatedAt: string;
  completedAt: string;
}
