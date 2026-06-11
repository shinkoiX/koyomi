export type NotificationType = 'shelf-scan' | 'metadata-scrape' | 'shelf-upload' | 'tracking-update';
export type NotificationSeverity = 'success' | 'warning' | 'error' | 'info';

export interface NotificationRecord {
  id: string;
  type: NotificationType;
  severity: NotificationSeverity;
  title: string;
  message: string;
  data: Record<string, unknown>;
  readAt: string;
  createdAt: string;
  expiresAt: string;
}

export interface CreateNotificationInput {
  type: NotificationType;
  severity: NotificationSeverity;
  title: string;
  message: string;
  data?: Record<string, unknown>;
  relatedId?: string;
}
