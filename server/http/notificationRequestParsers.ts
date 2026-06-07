import type {CreateNotificationInput} from '../types.js';
import {createShelfUploadNotificationInput} from '../notifications/notificationFormatters.js';

export function parseUploadNotificationInput(body: unknown):
  | {success: true; data: CreateNotificationInput}
  | {success: false; error: string} {
  if (!body || typeof body !== 'object') {
    return {success: false, error: 'Request body is required.'};
  }

  const input = body as Record<string, unknown>;
  const shelfId = typeof input.shelfId === 'string' ? input.shelfId.trim() : '';
  const shelfName = typeof input.shelfName === 'string' ? input.shelfName.trim() : '';
  const target = input.target;
  const totalCount = toNonNegativeInteger(input.totalCount);
  const successCount = toNonNegativeInteger(input.successCount);
  const failedCount = toNonNegativeInteger(input.failedCount);

  if (!shelfId || !shelfName) {
    return {success: false, error: 'Shelf id and name are required.'};
  }

  if (target !== 'files' && target !== 'collection') {
    return {success: false, error: 'Upload target is invalid.'};
  }

  if (totalCount === null || successCount === null || failedCount === null) {
    return {success: false, error: 'Upload counts must be non-negative integers.'};
  }

  if (successCount + failedCount !== totalCount) {
    return {success: false, error: 'Upload counts do not match the total count.'};
  }

  return {
    success: true,
    data: createShelfUploadNotificationInput({
      failedCount,
      shelfId,
      shelfName,
      successCount,
      target,
      totalCount,
    }),
  };
}

function toNonNegativeInteger(value: unknown): number | null {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 ? value : null;
}
