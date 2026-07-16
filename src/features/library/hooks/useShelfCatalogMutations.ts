import {useState, type Dispatch, type SetStateAction} from 'react';

import type {
  CreateShelfRequest,
  ScanShelfResult,
  UpdateShelfRequest,
} from '@/features/library/models/types';
import {libraryGateway} from '@/services/library/libraryGateway';

export function useShelfCatalogMutations({
  refreshCatalogData,
  setError,
}: {
  refreshCatalogData: () => void;
  setError: Dispatch<SetStateAction<string | null>>;
}) {
  const [activeScanShelfId, setActiveScanShelfId] = useState<string | null>(null);
  const [isCreatingShelf, setIsCreatingShelf] = useState(false);
  const [isDeletingShelf, setIsDeletingShelf] = useState(false);
  const [isScanningShelves, setIsScanningShelves] = useState(false);
  const [isUpdatingShelf, setIsUpdatingShelf] = useState(false);

  async function createShelf(input: CreateShelfRequest) {
    setIsCreatingShelf(true);
    try {
      await libraryGateway.createShelf(input);
      completeMutation();
    } finally {
      setIsCreatingShelf(false);
    }
  }

  async function updateShelf(shelfId: string, input: UpdateShelfRequest) {
    setIsUpdatingShelf(true);
    try {
      await libraryGateway.updateShelf(shelfId, input);
      completeMutation();
    } finally {
      setIsUpdatingShelf(false);
    }
  }

  async function deleteShelf(shelfId: string) {
    setIsDeletingShelf(true);
    try {
      await libraryGateway.deleteShelf(shelfId);
      completeMutation();
    } finally {
      setIsDeletingShelf(false);
    }
  }

  async function scanShelves(shelfIds: string[]) {
    if (shelfIds.length === 0) {
      return [] as ScanShelfResult[];
    }

    setIsScanningShelves(true);
    const results: ScanShelfResult[] = [];

    try {
      for (const shelfId of shelfIds) {
        setActiveScanShelfId(shelfId);
        results.push(await libraryGateway.scanShelf(shelfId, {notify: shelfIds.length === 1}));
      }

      if (shelfIds.length > 1) {
        void createShelfScanSummaryNotification(shelfIds.length, results, 0);
      }
      completeMutation();
      return results;
    } catch (error) {
      if (shelfIds.length > 1) {
        void createShelfScanSummaryNotification(
          shelfIds.length,
          results,
          shelfIds.length - results.length,
        );
      }
      completeMutation();
      throw error;
    } finally {
      setActiveScanShelfId(null);
      setIsScanningShelves(false);
    }
  }

  function completeMutation() {
    refreshCatalogData();
    setError(null);
  }

  return {
    activeScanShelfId,
    createShelf,
    deleteShelf,
    isCreatingShelf,
    isDeletingShelf,
    isScanningShelves,
    isUpdatingShelf,
    scanShelf: async (shelfId: string) => (await scanShelves([shelfId]))[0],
    scanShelves,
    updateShelf,
  };
}

async function createShelfScanSummaryNotification(
  shelfCount: number,
  results: ScanShelfResult[],
  failedShelfCount: number,
) {
  try {
    await libraryGateway.createShelfScanSummaryNotification({
      ...summarizeScanResults(results),
      failedShelfCount,
      kind: 'shelf-scan-summary',
      shelfCount,
    });
  } catch {
    // Scan results remain authoritative when the optional inbox update fails.
  }
}

export function summarizeScanResults(results: ScanShelfResult[]) {
  return results.reduce(
    (summary, result) => ({
      duplicateFileCount: summary.duplicateFileCount + result.duplicateFileCount,
      errorCount: summary.errorCount + result.errors.length,
      importedBookCount: summary.importedBookCount + result.importedBookCount,
      missingFileCount: summary.missingFileCount + result.missingFileCount,
      scannedFileCount: summary.scannedFileCount + result.scannedFileCount,
      skippedFileCount: summary.skippedFileCount + result.skippedFileCount,
      unchangedFileCount: summary.unchangedFileCount + result.unchangedFileCount,
      updatedFileCount: summary.updatedFileCount + result.updatedFileCount,
    }),
    {
      duplicateFileCount: 0,
      errorCount: 0,
      importedBookCount: 0,
      missingFileCount: 0,
      scannedFileCount: 0,
      skippedFileCount: 0,
      unchangedFileCount: 0,
      updatedFileCount: 0,
    },
  );
}
