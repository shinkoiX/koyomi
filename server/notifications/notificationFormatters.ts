import type {
  CreateNotificationInput,
  MetadataScrapeJobRecord,
  NotificationSeverity,
  ShelfRecord,
  ShelfScanResult,
} from '../types.js';

export function createShelfScanNotificationInput(
  shelf: ShelfRecord,
  result: ShelfScanResult,
): CreateNotificationInput {
  const errorCount = result.errors.length;
  const severity: NotificationSeverity = errorCount > 0 ? 'warning' : 'success';

  return {
    data: {
      duplicateFileCount: result.duplicateFileCount,
      errorCount,
      importedBookCount: result.importedBookCount,
      missingFileCount: result.missingFileCount,
      scannedFileCount: result.scannedFileCount,
      shelfId: shelf.id,
      shelfName: shelf.name,
      skippedFileCount: result.skippedFileCount,
      unchangedFileCount: result.unchangedFileCount,
      updatedFileCount: result.updatedFileCount,
    },
    message: [
      `${result.scannedFileCount} files checked`,
      `${result.importedBookCount} imported`,
      `${result.updatedFileCount} updated`,
      `${result.skippedFileCount} skipped`,
      `${errorCount} errors`,
    ].join(', '),
    severity,
    title: `Scan completed: ${shelf.name}`,
    type: 'shelf-scan',
  };
}

export function createShelfScanFailedNotificationInput(
  shelf: ShelfRecord,
  errorMessage: string,
): CreateNotificationInput {
  return {
    data: {
      error: errorMessage,
      shelfId: shelf.id,
      shelfName: shelf.name,
    },
    message: errorMessage,
    severity: 'error',
    title: `Scan failed: ${shelf.name}`,
    type: 'shelf-scan',
  };
}

export function createShelfScanSummaryNotificationInput(input: {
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
}): CreateNotificationInput {
  const severity: NotificationSeverity = input.failedShelfCount > 0 || input.errorCount > 0 ? 'warning' : 'success';

  return {
    data: input,
    message: [
      `${input.shelfCount} shelves scanned`,
      `${input.scannedFileCount} files checked`,
      `${input.importedBookCount} imported`,
      `${input.updatedFileCount} updated`,
      `${input.skippedFileCount} skipped`,
      `${input.errorCount} errors`,
    ].join(', '),
    severity,
    title: 'Scan completed: all shelves',
    type: 'shelf-scan',
  };
}

export function createMetadataScrapeNotificationInput(job: MetadataScrapeJobRecord): CreateNotificationInput {
  const severity: NotificationSeverity = job.errorCount > 0 ? 'warning' : 'success';

  return {
    data: {
      appliedCount: job.appliedCount,
      completedCount: job.completedCount,
      errorCount: job.errorCount,
      jobId: job.id,
      skippedCount: job.skippedCount,
      sourceId: job.sourceId,
      totalCount: job.totalCount,
    },
    message: [
      `${job.totalCount} books checked`,
      `${job.appliedCount} applied`,
      `${job.errorCount} failed`,
      `${job.skippedCount} skipped`,
    ].join(', '),
    relatedId: job.id,
    severity,
    title: `Metadata refresh completed: ${job.sourceId}`,
    type: 'metadata-scrape',
  };
}

export function createShelfUploadNotificationInput(input: {
  failedCount: number;
  shelfId: string;
  shelfName: string;
  successCount: number;
  target: 'files' | 'collection';
  totalCount: number;
}): CreateNotificationInput {
  const severity: NotificationSeverity = input.failedCount > 0 ? 'warning' : 'success';

  return {
    data: input,
    message: [
      `${input.totalCount} files selected`,
      `${input.successCount} uploaded`,
      `${input.failedCount} failed`,
    ].join(', '),
    severity,
    title: `Upload completed: ${input.shelfName}`,
    type: 'shelf-upload',
  };
}
