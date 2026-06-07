import {
  createNotification,
  deleteReadNotifications,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from './notifications/notificationRepository.js';
import type {CreateNotificationInput} from './types.js';

export function listNotificationRecords() {
  return listNotifications();
}

export function createNotificationRecord(input: CreateNotificationInput) {
  return createNotification(input);
}

export function markNotificationRecordRead(notificationId: string) {
  return markNotificationRead(notificationId);
}

export function markAllNotificationRecordsRead() {
  markAllNotificationsRead();
}

export function deleteReadNotificationRecords() {
  deleteReadNotifications();
}
