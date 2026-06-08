import {database} from '../database.js';
import type {TrackingUpdateStatus} from '../types.js';

export interface TrackingUpdateCheckRecord {
  subscriptionId: string;
  lastCheckedAt: string;
  remoteUpdatedAt: string;
  localUpdatedAt: string;
  pendingEpisodeCount: number;
  status: TrackingUpdateStatus;
  error: string;
  lastDownloadJobId: string;
  updatedAt: string;
}

export function upsertTrackingUpdateCheck(input: {
  error?: string;
  lastCheckedAt: string;
  lastDownloadJobId?: string;
  localUpdatedAt: string;
  pendingEpisodeCount: number;
  remoteUpdatedAt: string;
  status: TrackingUpdateStatus;
  subscriptionId: string;
}) {
  const timestamp = new Date().toISOString();

  database
    .prepare(`
      INSERT INTO tracking_update_checks (
        subscription_id,
        last_checked_at,
        remote_updated_at,
        local_updated_at,
        pending_episode_count,
        status,
        error,
        last_download_job_id,
        updated_at
      )
      VALUES (
        @subscription_id,
        @last_checked_at,
        @remote_updated_at,
        @local_updated_at,
        @pending_episode_count,
        @status,
        @error,
        @last_download_job_id,
        @updated_at
      )
      ON CONFLICT(subscription_id) DO UPDATE SET
        last_checked_at = excluded.last_checked_at,
        remote_updated_at = excluded.remote_updated_at,
        local_updated_at = excluded.local_updated_at,
        pending_episode_count = excluded.pending_episode_count,
        status = excluded.status,
        error = excluded.error,
        last_download_job_id = CASE
          WHEN excluded.last_download_job_id = '' THEN tracking_update_checks.last_download_job_id
          ELSE excluded.last_download_job_id
        END,
        updated_at = excluded.updated_at
    `)
    .run({
      subscription_id: input.subscriptionId,
      last_checked_at: input.lastCheckedAt,
      remote_updated_at: input.remoteUpdatedAt,
      local_updated_at: input.localUpdatedAt,
      pending_episode_count: input.pendingEpisodeCount,
      status: input.status,
      error: input.error ?? '',
      last_download_job_id: input.lastDownloadJobId ?? '',
      updated_at: timestamp,
    });
}
