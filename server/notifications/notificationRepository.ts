import {randomUUID} from 'node:crypto';

import {database} from '../database.js';
import type {CreateNotificationInput, NotificationRecord, NotificationSeverity, NotificationType} from '../types.js';

const retentionDays = 30;
const notificationLimit = 50;

interface NotificationRow {
  id: string;
  type: NotificationType;
  severity: NotificationSeverity;
  title: string;
  message: string;
  data_json: string;
  related_id: string | null;
  read_at: string;
  created_at: string;
  expires_at: string;
}

export function createNotification(input: CreateNotificationInput): NotificationRecord {
  deleteExpiredNotifications();

  const now = new Date().toISOString();
  const expiresAt = new Date(Date.now() + retentionDays * 24 * 60 * 60 * 1000).toISOString();
  const id = randomUUID();
  const readAt = input.severity === 'success' ? now : '';

  database
    .prepare(`
      INSERT OR IGNORE INTO notifications (
        id, type, severity, title, message, data_json, related_id, read_at, created_at, expires_at
      )
      VALUES (
        @id, @type, @severity, @title, @message, @data_json, @related_id, @read_at, @created_at, @expires_at
      )
    `)
    .run({
      created_at: now,
      data_json: JSON.stringify(input.data ?? {}),
      expires_at: expiresAt,
      id,
      message: input.message,
      read_at: readAt,
      related_id: input.relatedId ?? null,
      severity: input.severity,
      title: input.title,
      type: input.type,
    });

  deleteOldNotifications();

  return getNotificationByRelatedId(input.type, input.relatedId) ?? getNotification(id)!;
}

export function listNotifications(): NotificationRecord[] {
  deleteExpiredNotifications();

  return (
    database
      .prepare(`
        SELECT *
        FROM notifications
        ORDER BY created_at DESC
        LIMIT ${notificationLimit}
      `)
      .all() as NotificationRow[]
  ).map(toNotificationRecord);
}

export function markNotificationRead(notificationId: string): NotificationRecord | null {
  const now = new Date().toISOString();

  database
    .prepare(`
      UPDATE notifications
      SET read_at = CASE WHEN read_at = '' THEN @read_at ELSE read_at END
      WHERE id = @id
    `)
    .run({id: notificationId, read_at: now});

  return getNotification(notificationId);
}

export function markAllNotificationsRead() {
  const now = new Date().toISOString();

  database
    .prepare(`
      UPDATE notifications
      SET read_at = @read_at
      WHERE read_at = ''
    `)
    .run({read_at: now});
}

export function deleteReadNotifications() {
  database
    .prepare(`
      DELETE FROM notifications
      WHERE read_at != ''
    `)
    .run();
}

export function deleteExpiredNotifications() {
  database
    .prepare(`
      DELETE FROM notifications
      WHERE expires_at < ?
    `)
    .run(new Date().toISOString());
}

function deleteOldNotifications() {
  database
    .prepare(`
      DELETE FROM notifications
      WHERE id NOT IN (
        SELECT id
        FROM notifications
        ORDER BY created_at DESC, id DESC
        LIMIT ${notificationLimit}
      )
    `)
    .run();
}

function getNotification(notificationId: string): NotificationRecord | null {
  const row = database
    .prepare('SELECT * FROM notifications WHERE id = ?')
    .get(notificationId) as NotificationRow | undefined;

  return row ? toNotificationRecord(row) : null;
}

function getNotificationByRelatedId(type: NotificationType, relatedId: string | undefined) {
  if (!relatedId) {
    return null;
  }

  const row = database
    .prepare('SELECT * FROM notifications WHERE type = ? AND related_id = ?')
    .get(type, relatedId) as NotificationRow | undefined;

  return row ? toNotificationRecord(row) : null;
}

function toNotificationRecord(row: NotificationRow): NotificationRecord {
  return {
    createdAt: row.created_at,
    data: JSON.parse(row.data_json) as Record<string, unknown>,
    expiresAt: row.expires_at,
    id: row.id,
    message: row.message,
    readAt: row.read_at,
    severity: row.severity,
    title: row.title,
    type: row.type,
  };
}
