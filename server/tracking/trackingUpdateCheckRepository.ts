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
  failureCount: number;
  lastDownloadJobId: string;
  updatedAt: string;
}

export function getTrackingUpdateCheckBySubscriptionId(subscriptionId: string) {
  const row = database
    .prepare(`
      SELECT
        subscription_id,
        last_checked_at,
        remote_updated_at,
        local_updated_at,
        pending_episode_count,
        status,
        error,
        failure_count,
        last_download_job_id,
        updated_at
      FROM tracking_update_checks
      WHERE subscription_id = ?
    `)
    .get(subscriptionId) as TrackingUpdateCheckRow | undefined;

  return row ? mapTrackingUpdateCheckRow(row) : null;
}

export function upsertTrackingUpdateCheck(input: {
  error?: string;
  failureCount?: number;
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
        failure_count,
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
        @failure_count,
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
        failure_count = excluded.failure_count,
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
      failure_count: input.failureCount ?? 0,
      last_download_job_id: input.lastDownloadJobId ?? '',
      updated_at: timestamp,
    });
}

interface TrackingUpdateCheckRow {
  subscription_id: string;
  last_checked_at: string;
  remote_updated_at: string;
  local_updated_at: string;
  pending_episode_count: number;
  status: TrackingUpdateStatus;
  error: string;
  failure_count: number;
  last_download_job_id: string;
  updated_at: string;
}

function mapTrackingUpdateCheckRow(row: TrackingUpdateCheckRow): TrackingUpdateCheckRecord {
  return {
    subscriptionId: row.subscription_id,
    lastCheckedAt: row.last_checked_at,
    remoteUpdatedAt: row.remote_updated_at,
    localUpdatedAt: row.local_updated_at,
    pendingEpisodeCount: row.pending_episode_count,
    status: row.status,
    error: row.error,
    failureCount: row.failure_count,
    lastDownloadJobId: row.last_download_job_id,
    updatedAt: row.updated_at,
  };
}
