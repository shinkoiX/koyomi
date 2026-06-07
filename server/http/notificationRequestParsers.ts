import type {CreateNotificationInput} from '../types.js';
import {
  createShelfScanSummaryNotificationInput,
  createShelfUploadNotificationInput,
} from '../notifications/notificationFormatters.js';

export function parseNotificationCreateInput(body: unknown):
  | {success: true; data: CreateNotificationInput}
  | {success: false; error: string} {
  if (!body || typeof body !== 'object') {
    return {success: false, error: 'Request body is required.'};
  }

  const input = body as Record<string, unknown>;
  const kind = input.kind;

  if (kind === 'shelf-scan-summary') {
    return parseShelfScanSummaryNotificationInput(input);
  }

  if (kind !== 'shelf-upload') {
    return {success: false, error: 'Notification kind is invalid.'};
  }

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

function parseShelfScanSummaryNotificationInput(input: Record<string, unknown>):
  | {success: true; data: CreateNotificationInput}
  | {success: false; error: string} {
  const duplicateFileCount = toNonNegativeInteger(input.duplicateFileCount);
  const errorCount = toNonNegativeInteger(input.errorCount);
  const failedShelfCount = toNonNegativeInteger(input.failedShelfCount);
  const importedBookCount = toNonNegativeInteger(input.importedBookCount);
  const missingFileCount = toNonNegativeInteger(input.missingFileCount);
  const scannedFileCount = toNonNegativeInteger(input.scannedFileCount);
  const shelfCount = toNonNegativeInteger(input.shelfCount);
  const skippedFileCount = toNonNegativeInteger(input.skippedFileCount);
  const unchangedFileCount = toNonNegativeInteger(input.unchangedFileCount);
  const updatedFileCount = toNonNegativeInteger(input.updatedFileCount);

  if (
    duplicateFileCount === null ||
    errorCount === null ||
    failedShelfCount === null ||
    importedBookCount === null ||
    missingFileCount === null ||
    scannedFileCount === null ||
    shelfCount === null ||
    skippedFileCount === null ||
    unchangedFileCount === null ||
    updatedFileCount === null
  ) {
    return {success: false, error: 'Scan summary counts must be non-negative integers.'};
  }

  return {
    success: true,
    data: createShelfScanSummaryNotificationInput({
      duplicateFileCount,
      errorCount,
      failedShelfCount,
      importedBookCount,
      missingFileCount,
      scannedFileCount,
      shelfCount,
      skippedFileCount,
      unchangedFileCount,
      updatedFileCount,
    }),
  };
}

function toNonNegativeInteger(value: unknown): number | null {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 ? value : null;
}
