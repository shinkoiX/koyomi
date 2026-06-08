import {randomUUID} from 'node:crypto';

import {database} from '../database.js';
import type {TrackingDownloadJobRecord} from '../types.js';

interface TrackingDownloadJobRow {
  id: string;
  plugin_id: string;
  subscription_id: string;
  status: TrackingDownloadJobRecord['status'];
  error: string;
  output_path: string;
  downloaded_episode_count: number;
  total_episode_count: number;
  created_at: string;
  updated_at: string;
  completed_at: string;
}

export function createTrackingDownloadJob(input: {pluginId: string; subscriptionId: string}) {
  const timestamp = new Date().toISOString();
  const job: TrackingDownloadJobRecord = {
    id: randomUUID(),
    pluginId: input.pluginId,
    subscriptionId: input.subscriptionId,
    status: 'pending',
    error: '',
    outputPath: '',
    downloadedEpisodeCount: 0,
    totalEpisodeCount: 0,
    createdAt: timestamp,
    updatedAt: timestamp,
    completedAt: '',
  };

  database
    .prepare(`
      INSERT INTO tracking_download_jobs (
        id,
        plugin_id,
        subscription_id,
        status,
        error,
        output_path,
        downloaded_episode_count,
        total_episode_count,
        created_at,
        updated_at,
        completed_at
      )
      VALUES (
        @id,
        @plugin_id,
        @subscription_id,
        @status,
        @error,
        @output_path,
        @downloaded_episode_count,
        @total_episode_count,
        @created_at,
        @updated_at,
        @completed_at
      )
    `)
    .run({
      id: job.id,
      plugin_id: job.pluginId,
      subscription_id: job.subscriptionId,
      status: job.status,
      error: job.error,
      output_path: job.outputPath,
      downloaded_episode_count: job.downloadedEpisodeCount,
      total_episode_count: job.totalEpisodeCount,
      created_at: job.createdAt,
      updated_at: job.updatedAt,
      completed_at: job.completedAt,
    });

  return job;
}

export function getTrackingDownloadJob(jobId: string) {
  const row = database
    .prepare('SELECT * FROM tracking_download_jobs WHERE id = ?')
    .get(jobId) as TrackingDownloadJobRow | undefined;

  return row ? mapTrackingDownloadJobRow(row) : null;
}

export function getActiveTrackingDownloadJobBySubscriptionId(subscriptionId: string) {
  const row = database
    .prepare(`
      SELECT * FROM tracking_download_jobs
      WHERE subscription_id = ?
        AND status IN ('pending', 'running')
      ORDER BY datetime(created_at) DESC, id DESC
      LIMIT 1
    `)
    .get(subscriptionId) as TrackingDownloadJobRow | undefined;

  return row ? mapTrackingDownloadJobRow(row) : null;
}

export function markTrackingDownloadJobRunning(jobId: string) {
  const timestamp = new Date().toISOString();

  database
    .prepare(`
      UPDATE tracking_download_jobs
      SET status = 'running', updated_at = ?
      WHERE id = ?
    `)
    .run(timestamp, jobId);
}

export function updateTrackingDownloadJobProgress(
  jobId: string,
  progress: {downloadedEpisodeCount: number; totalEpisodeCount: number},
) {
  const timestamp = new Date().toISOString();

  database
    .prepare(`
      UPDATE tracking_download_jobs
      SET downloaded_episode_count = ?,
          total_episode_count = ?,
          updated_at = ?
      WHERE id = ?
    `)
    .run(progress.downloadedEpisodeCount, progress.totalEpisodeCount, timestamp, jobId);
}

export function markTrackingDownloadJobCompleted(jobId: string, outputPath: string) {
  const timestamp = new Date().toISOString();

  database
    .prepare(`
      UPDATE tracking_download_jobs
      SET status = 'completed',
          output_path = ?,
          updated_at = ?,
          completed_at = ?
      WHERE id = ?
    `)
    .run(outputPath, timestamp, timestamp, jobId);
}

export function markTrackingDownloadJobError(jobId: string, error: string) {
  const timestamp = new Date().toISOString();

  database
    .prepare(`
      UPDATE tracking_download_jobs
      SET status = 'error',
          error = ?,
          updated_at = ?,
          completed_at = ?
      WHERE id = ?
    `)
    .run(error, timestamp, timestamp, jobId);
}

function mapTrackingDownloadJobRow(row: TrackingDownloadJobRow): TrackingDownloadJobRecord {
  return {
    id: row.id,
    pluginId: row.plugin_id,
    subscriptionId: row.subscription_id,
    status: row.status,
    error: row.error,
    outputPath: row.output_path,
    downloadedEpisodeCount: row.downloaded_episode_count,
    totalEpisodeCount: row.total_episode_count,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    completedAt: row.completed_at,
  };
}
