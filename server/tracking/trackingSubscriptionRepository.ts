import {randomUUID} from 'node:crypto';

import {database} from '../database.js';
import type {TrackingSubscriptionRecord} from '../types.js';

interface TrackingSubscriptionRow {
  id: string;
  plugin_id: string;
  external_id: string;
  external_url: string;
  title: string;
  shelf_id: string;
  shelf_name: string;
  book_id: string | null;
  book_title: string | null;
  enabled: number;
  last_checked_at: string | null;
  last_download_job_id: string | null;
  last_update_error: string | null;
  last_update_status: TrackingSubscriptionRecord['lastUpdateStatus'] | null;
  local_updated_at: string | null;
  pending_episode_count: number | null;
  remote_updated_at: string | null;
  created_at: string;
  updated_at: string;
}

export class TrackingSubscriptionNotFoundError extends Error {
  constructor() {
    super('Tracking subscription not found.');
    this.name = 'TrackingSubscriptionNotFoundError';
  }
}

export function listTrackingSubscriptionsByPluginId(pluginId: string) {
  const rows = database
    .prepare(`
      SELECT
        tracking_subscriptions.id,
        tracking_subscriptions.plugin_id,
        tracking_subscriptions.external_id,
        tracking_subscriptions.external_url,
        tracking_subscriptions.title,
        tracking_subscriptions.shelf_id,
        shelves.name AS shelf_name,
        tracking_subscriptions.book_id,
        books.title AS book_title,
        tracking_subscriptions.enabled,
        tracking_update_checks.last_checked_at,
        tracking_update_checks.last_download_job_id,
        tracking_update_checks.error AS last_update_error,
        tracking_update_checks.status AS last_update_status,
        tracking_update_checks.local_updated_at,
        tracking_update_checks.pending_episode_count,
        tracking_update_checks.remote_updated_at,
        tracking_subscriptions.created_at,
        tracking_subscriptions.updated_at
      FROM tracking_subscriptions
      INNER JOIN shelves ON shelves.id = tracking_subscriptions.shelf_id
      LEFT JOIN books ON books.id = tracking_subscriptions.book_id
      LEFT JOIN tracking_update_checks
        ON tracking_update_checks.subscription_id = tracking_subscriptions.id
      WHERE tracking_subscriptions.plugin_id = ?
      ORDER BY tracking_subscriptions.enabled DESC,
               lower(tracking_subscriptions.title) ASC,
               tracking_subscriptions.created_at ASC
    `)
    .all(pluginId) as TrackingSubscriptionRow[];

  return rows.map(mapTrackingSubscriptionRow);
}

export function getTrackingSubscriptionById(pluginId: string, subscriptionId: string) {
  const row = database
    .prepare(`
      SELECT
        tracking_subscriptions.id,
        tracking_subscriptions.plugin_id,
        tracking_subscriptions.external_id,
        tracking_subscriptions.external_url,
        tracking_subscriptions.title,
        tracking_subscriptions.shelf_id,
        shelves.name AS shelf_name,
        tracking_subscriptions.book_id,
        books.title AS book_title,
        tracking_subscriptions.enabled,
        tracking_update_checks.last_checked_at,
        tracking_update_checks.last_download_job_id,
        tracking_update_checks.error AS last_update_error,
        tracking_update_checks.status AS last_update_status,
        tracking_update_checks.local_updated_at,
        tracking_update_checks.pending_episode_count,
        tracking_update_checks.remote_updated_at,
        tracking_subscriptions.created_at,
        tracking_subscriptions.updated_at
      FROM tracking_subscriptions
      INNER JOIN shelves ON shelves.id = tracking_subscriptions.shelf_id
      LEFT JOIN books ON books.id = tracking_subscriptions.book_id
      LEFT JOIN tracking_update_checks
        ON tracking_update_checks.subscription_id = tracking_subscriptions.id
      WHERE tracking_subscriptions.plugin_id = ? AND tracking_subscriptions.id = ?
    `)
    .get(pluginId, subscriptionId) as TrackingSubscriptionRow | undefined;

  return row ? mapTrackingSubscriptionRow(row) : null;
}

export function upsertTrackingSubscription(input: {
  bookId: string | null;
  enabled: boolean;
  externalId: string;
  externalUrl: string;
  pluginId: string;
  shelfId: string;
  title: string;
}) {
  const existing = getTrackingSubscriptionByExternalId(input.pluginId, input.externalId);
  const timestamp = new Date().toISOString();

  if (existing) {
    database
      .prepare(`
        UPDATE tracking_subscriptions
        SET external_url = @external_url,
            title = @title,
            shelf_id = @shelf_id,
            book_id = @book_id,
            enabled = @enabled,
            updated_at = @updated_at
        WHERE id = @id
      `)
      .run({
        id: existing.id,
        external_url: input.externalUrl,
        title: input.title,
        shelf_id: input.shelfId,
        book_id: input.bookId,
        enabled: input.enabled ? 1 : 0,
        updated_at: timestamp,
      });

    const updatedSubscription = getTrackingSubscriptionById(input.pluginId, existing.id);

    if (!updatedSubscription) {
      throw new TrackingSubscriptionNotFoundError();
    }

    return updatedSubscription;
  }

  const id = randomUUID();

  database
    .prepare(`
      INSERT INTO tracking_subscriptions (
        id,
        plugin_id,
        external_id,
        external_url,
        title,
        shelf_id,
        book_id,
        enabled,
        created_at,
        updated_at
      )
      VALUES (
        @id,
        @plugin_id,
        @external_id,
        @external_url,
        @title,
        @shelf_id,
        @book_id,
        @enabled,
        @created_at,
        @updated_at
      )
    `)
    .run({
      id,
      plugin_id: input.pluginId,
      external_id: input.externalId,
      external_url: input.externalUrl,
      title: input.title,
      shelf_id: input.shelfId,
      book_id: input.bookId,
      enabled: input.enabled ? 1 : 0,
      created_at: timestamp,
      updated_at: timestamp,
    });

  const subscription = getTrackingSubscriptionById(input.pluginId, id);

  if (!subscription) {
    throw new TrackingSubscriptionNotFoundError();
  }

  return subscription;
}

export function updateTrackingSubscriptionEnabled(pluginId: string, subscriptionId: string, enabled: boolean) {
  const updatedAt = new Date().toISOString();
  const result = database
    .prepare(`
      UPDATE tracking_subscriptions
      SET enabled = ?, updated_at = ?
      WHERE plugin_id = ? AND id = ?
    `)
    .run(enabled ? 1 : 0, updatedAt, pluginId, subscriptionId);

  if (result.changes === 0) {
    throw new TrackingSubscriptionNotFoundError();
  }

  const subscription = getTrackingSubscriptionById(pluginId, subscriptionId);

  if (!subscription) {
    throw new TrackingSubscriptionNotFoundError();
  }

  return subscription;
}

export function deleteTrackingSubscriptionById(pluginId: string, subscriptionId: string) {
  const result = database
    .prepare('DELETE FROM tracking_subscriptions WHERE plugin_id = ? AND id = ?')
    .run(pluginId, subscriptionId);

  if (result.changes === 0) {
    throw new TrackingSubscriptionNotFoundError();
  }
}

function getTrackingSubscriptionByExternalId(pluginId: string, externalId: string) {
  const row = database
    .prepare(`
      SELECT
        tracking_subscriptions.id,
        tracking_subscriptions.plugin_id,
        tracking_subscriptions.external_id,
        tracking_subscriptions.external_url,
        tracking_subscriptions.title,
        tracking_subscriptions.shelf_id,
        shelves.name AS shelf_name,
        tracking_subscriptions.book_id,
        books.title AS book_title,
        tracking_subscriptions.enabled,
        tracking_update_checks.last_checked_at,
        tracking_update_checks.last_download_job_id,
        tracking_update_checks.error AS last_update_error,
        tracking_update_checks.status AS last_update_status,
        tracking_update_checks.local_updated_at,
        tracking_update_checks.pending_episode_count,
        tracking_update_checks.remote_updated_at,
        tracking_subscriptions.created_at,
        tracking_subscriptions.updated_at
      FROM tracking_subscriptions
      INNER JOIN shelves ON shelves.id = tracking_subscriptions.shelf_id
      LEFT JOIN books ON books.id = tracking_subscriptions.book_id
      LEFT JOIN tracking_update_checks
        ON tracking_update_checks.subscription_id = tracking_subscriptions.id
      WHERE tracking_subscriptions.plugin_id = ? AND tracking_subscriptions.external_id = ?
    `)
    .get(pluginId, externalId) as TrackingSubscriptionRow | undefined;

  return row ? mapTrackingSubscriptionRow(row) : null;
}

function mapTrackingSubscriptionRow(row: TrackingSubscriptionRow): TrackingSubscriptionRecord {
  return {
    id: row.id,
    pluginId: row.plugin_id,
    externalId: row.external_id,
    externalUrl: row.external_url,
    title: row.title,
    shelfId: row.shelf_id,
    shelfName: row.shelf_name,
    bookId: row.book_id,
    bookTitle: row.book_title,
    enabled: row.enabled === 1,
    lastCheckedAt: row.last_checked_at ?? '',
    lastDownloadJobId: row.last_download_job_id ?? '',
    lastUpdateError: row.last_update_error ?? '',
    lastUpdateStatus: row.last_update_status ?? 'never',
    localUpdatedAt: row.local_updated_at ?? '',
    pendingEpisodeCount: row.pending_episode_count ?? 0,
    remoteUpdatedAt: row.remote_updated_at ?? '',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
