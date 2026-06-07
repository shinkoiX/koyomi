import {
  createNotification,
  deleteReadNotifications,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from './notifications/notificationRepository.js';
import {broadcastNotificationsChanged} from './notifications/notificationEvents.js';
import type {CreateNotificationInput} from './types.js';

export function listNotificationRecords() {
  return listNotifications();
}

export function createNotificationRecord(input: CreateNotificationInput) {
  const notification = createNotification(input);

  broadcastNotificationsChanged();
  return notification;
}

export function markNotificationRecordRead(notificationId: string) {
  const notification = markNotificationRead(notificationId);

  if (notification) {
    broadcastNotificationsChanged();
  }

  return notification;
}

export function markAllNotificationRecordsRead() {
  markAllNotificationsRead();
  broadcastNotificationsChanged();
}

export function deleteReadNotificationRecords() {
  deleteReadNotifications();
  broadcastNotificationsChanged();
}
