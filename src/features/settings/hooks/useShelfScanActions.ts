import {useState} from 'react';

import type {ScanShelfResult, SettingsShelfCard} from '@/features/library/models/types';
import {
  isShelfScanSupported,
  type ScanFeedback,
} from '@/features/settings/models/shelfManagement';
import {formatShelfScanFeedback} from '@/features/settings/models/shelfScanFeedback';
import {messages} from '@/i18n';

export function useShelfScanActions({
  activeUploadShelf,
  isScanningShelves,
  onScanShelf,
  onScanShelves,
  shelves,
}: {
  activeUploadShelf: SettingsShelfCard | null;
  isScanningShelves: boolean;
  onScanShelf: (shelfId: string) => Promise<ScanShelfResult>;
  onScanShelves: (shelfIds: string[]) => Promise<ScanShelfResult[]>;
  shelves: SettingsShelfCard[];
}) {
  const [scanFeedback, setScanFeedback] = useState<ScanFeedback | null>(null);
  const [uploadScanFeedback, setUploadScanFeedback] = useState<ScanFeedback | null>(null);
  const supportedShelfIds = shelves
    .filter((shelf) => isShelfScanSupported(shelf.bookType))
    .map((shelf) => shelf.id);

  async function scanSupportedShelves() {
    if (isScanningShelves) {
      return;
    }

    if (supportedShelfIds.length === 0) {
      setScanFeedback({
        message: messages.settings.shelfScan.noSupportedShelves,
        tone: 'muted',
      });
      return;
    }

    try {
      setScanFeedback(null);
      setScanFeedback(
        formatShelfScanFeedback(await onScanShelves(supportedShelfIds), supportedShelfIds.length),
      );
    } catch (error) {
      setScanFeedback({message: getErrorMessage(error), tone: 'danger'});
    }
  }

  async function scanActiveUploadShelf() {
    if (
      !activeUploadShelf
      || !isShelfScanSupported(activeUploadShelf.bookType)
      || isScanningShelves
    ) {
      return;
    }

    try {
      setUploadScanFeedback(null);
      setUploadScanFeedback(
        formatShelfScanFeedback([await onScanShelf(activeUploadShelf.id)], 1),
      );
    } catch (error) {
      setUploadScanFeedback({message: getErrorMessage(error), tone: 'danger'});
    }
  }

  return {
    activeUploadShelfCanScan:
      activeUploadShelf ? isShelfScanSupported(activeUploadShelf.bookType) : false,
    clearUploadScanFeedback: () => setUploadScanFeedback(null),
    hasSupportedScanShelves: supportedShelfIds.length > 0,
    hasUnsupportedScanShelves:
      shelves.some((shelf) => !isShelfScanSupported(shelf.bookType)),
    scanActiveUploadShelf,
    scanFeedback,
    scanSupportedShelves,
    uploadScanFeedback,
  };
}

function getErrorMessage(error: unknown) {
  return error instanceof Error && error.message ? error.message : messages.common.requestFailed;
}
