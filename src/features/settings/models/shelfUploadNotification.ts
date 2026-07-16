import {libraryGateway} from '@/services/library/libraryGateway';

import type {ShelfUploadTarget} from './shelfUpload';

export async function createUploadBatchNotification(input: {
  failedCount: number;
  onNotificationCreated?: () => void;
  shelfId: string;
  shelfName: string;
  successCount: number;
  target: ShelfUploadTarget;
  totalCount: number;
}) {
  try {
    await libraryGateway.createUploadNotification({...input, kind: 'shelf-upload'});
    input.onNotificationCreated?.();
  } catch {
    // The upload result remains authoritative when the optional inbox update fails.
  }
}
