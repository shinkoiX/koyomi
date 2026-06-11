import type {
  CreateShelfScanSummaryNotificationRequest,
  CreateUploadNotificationRequest,
  NotificationPayload,
  NotificationsPayload,
} from '@/features/library/models/types';
import {apiRequest} from '@/services/http/apiClient';

export interface NotificationGateway {
  createShelfScanSummaryNotification(input: CreateShelfScanSummaryNotificationRequest): Promise<NotificationPayload>;
  createUploadNotification(input: CreateUploadNotificationRequest): Promise<NotificationPayload>;
  deleteReadNotifications(): Promise<void>;
  getNotifications(): Promise<NotificationsPayload>;
  markAllNotificationsRead(): Promise<void>;
  markNotificationRead(notificationId: string): Promise<NotificationPayload>;
}

export const notificationGateway: NotificationGateway = {
  async createShelfScanSummaryNotification(input) {
    return apiRequest<NotificationPayload>('/api/notifications', {
      body: JSON.stringify(input),
      method: 'POST',
    });
  },

  async createUploadNotification(input) {
    return apiRequest<NotificationPayload>('/api/notifications', {
      body: JSON.stringify(input),
      method: 'POST',
    });
  },

  async deleteReadNotifications() {
    await apiRequest('/api/notifications/read', {
      method: 'DELETE',
    });
  },

  async getNotifications() {
    return apiRequest<NotificationsPayload>('/api/notifications');
  },

  async markAllNotificationsRead() {
    await apiRequest('/api/notifications/read-all', {
      method: 'POST',
    });
  },

  async markNotificationRead(notificationId) {
    return apiRequest<NotificationPayload>(`/api/notifications/${notificationId}/read`, {
      method: 'PATCH',
    });
  },
};
