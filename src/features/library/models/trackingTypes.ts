import type {Shelf} from './shelfTypes';

export interface TrackingSubscription {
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
  lastUpdateStatus: 'never' | 'checked' | 'update-found' | 'download-started' | 'error';
  localUpdatedAt: string;
  pendingEpisodeCount: number;
  remoteUpdatedAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface TrackingSubscriptionsPayload {
  subscriptions: TrackingSubscription[];
  shelves: Shelf[];
}

export interface TrackingSettings {
  downloadConcurrency: number;
  downloadIntervalMs: number;
  updateIntervalMinutes: number;
}

export interface CreateTrackingSubscriptionRequest {
  shelfId: string;
  url: string;
}

export interface UpdateTrackingSubscriptionRequest {
  enabled: boolean;
}

export type TrackingDownloadJobStatus = 'pending' | 'running' | 'completed' | 'error';

export interface TrackingDownloadJob {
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

export interface TrackingDownloadJobPayload {
  job: TrackingDownloadJob;
}
