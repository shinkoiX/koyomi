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

export interface NotificationsPayload {
  notifications: NotificationRecord[];
  unreadCount: number;
}

export interface NotificationPayload {
  notification: NotificationRecord;
}

export interface CreateUploadNotificationRequest {
  kind: 'shelf-upload';
  failedCount: number;
  shelfId: string;
  shelfName: string;
  successCount: number;
  target: 'files' | 'collection';
  totalCount: number;
}

export interface CreateShelfScanSummaryNotificationRequest {
  kind: 'shelf-scan-summary';
  duplicateFileCount: number;
  errorCount: number;
  failedShelfCount: number;
  importedBookCount: number;
  missingFileCount: number;
  scannedFileCount: number;
  shelfCount: number;
  skippedFileCount: number;
  unchangedFileCount: number;
  updatedFileCount: number;
}
