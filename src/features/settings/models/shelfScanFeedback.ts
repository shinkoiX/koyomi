import type {ScanShelfResult} from '@/features/library/models/types';
import {messages} from '@/i18n';

import {summarizeScanResults, type ScanFeedback} from './shelfManagement';

export function formatShelfScanFeedback(
  results: ScanShelfResult[],
  shelfCount: number,
): ScanFeedback {
  const summary = summarizeScanResults(results);
  const parts = [
    `${shelfCount} ${formatCountLabel(shelfCount, messages.settings.shelfScan.shelf, messages.settings.shelfScan.shelves)} ${messages.settings.shelfScan.scanned}`,
    `${summary.scannedFileCount} ${formatCountLabel(summary.scannedFileCount, messages.settings.shelfScan.epubFile, messages.settings.shelfScan.epubFiles)} ${messages.settings.shelfScan.checked}`,
    `${summary.importedBookCount} ${formatCountLabel(summary.importedBookCount, messages.settings.shelfScan.newBook, messages.settings.shelfScan.newBooks)}`,
  ];

  addOptionalCount(parts, summary.updatedFileCount, 'updatedFile', 'updatedFiles');
  if (summary.unchangedFileCount > 0) {
    parts.push(
      `${summary.unchangedFileCount} ${formatCountLabel(
        summary.unchangedFileCount,
        messages.settings.shelfScan.unchangedFile,
        messages.settings.shelfScan.unchangedFiles,
      )} ${messages.settings.shelfScan.skipped}`,
    );
  }
  addOptionalCount(parts, summary.duplicateFileCount, 'duplicateFile', 'duplicateFiles');
  addOptionalCount(parts, summary.missingFileCount, 'missingFile', 'missingFiles');
  addOptionalCount(parts, summary.errorCount, 'error', 'errors');

  return {
    message: parts.join(' · '),
    tone: summary.errorCount > 0 ? 'muted' : 'success',
  };
}

function addOptionalCount(
  parts: string[],
  count: number,
  singularKey: 'duplicateFile' | 'error' | 'missingFile' | 'updatedFile',
  pluralKey: 'duplicateFiles' | 'errors' | 'missingFiles' | 'updatedFiles',
) {
  if (count > 0) {
    parts.push(
      `${count} ${formatCountLabel(
        count,
        messages.settings.shelfScan[singularKey],
        messages.settings.shelfScan[pluralKey],
      )}`,
    );
  }
}

function formatCountLabel(count: number, singular: string, plural: string) {
  return count === 1 ? singular : plural;
}
