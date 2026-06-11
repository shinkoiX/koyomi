import {useCallback, useEffect, useRef, useState} from 'react';

import type {CreateShelfRequest, ScanShelfResult, UpdateShelfRequest} from '../models/types';

import {libraryGateway} from '@/services/library/libraryGateway';
import {toAuthenticatedEventSourceUrl} from '@/features/auth/models/authSession';
import {messages} from '@/i18n';

export function useLibraryCatalogViewModel() {
  const [error, setError] = useState<string | null>(null);
  const [isCreatingShelf, setIsCreatingShelf] = useState(false);
  const [isDeletingShelf, setIsDeletingShelf] = useState(false);
  const [isScanningShelves, setIsScanningShelves] = useState(false);
  const [isUpdatingShelf, setIsUpdatingShelf] = useState(false);
  const [deletingBookId, setDeletingBookId] = useState<string | null>(null);
  const [pendingFavoriteBookIds, setPendingFavoriteBookIds] = useState<ReadonlySet<string>>(() => new Set());
  const [activeScanShelfId, setActiveScanShelfId] = useState<string | null>(null);
  const catalogRefreshTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [refreshVersion, setRefreshVersion] = useState(0);

  const loadCatalog = useCallback(async () => {
    setError(null);
    setRefreshVersion((current) => current + 1);
  }, []);

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  useEffect(() => {
    const eventSource = new EventSource(toAuthenticatedEventSourceUrl('/api/catalog/events'));
    const handleCatalogChanged = () => {
      if (catalogRefreshTimeoutRef.current) {
        clearTimeout(catalogRefreshTimeoutRef.current);
      }

      catalogRefreshTimeoutRef.current = setTimeout(() => {
        catalogRefreshTimeoutRef.current = null;
        void loadCatalog();
      }, 150);
    };

    eventSource.addEventListener('catalog-changed', handleCatalogChanged);

    return () => {
      if (catalogRefreshTimeoutRef.current) {
        clearTimeout(catalogRefreshTimeoutRef.current);
      }

      eventSource.removeEventListener('catalog-changed', handleCatalogChanged);
      eventSource.close();
    };
  }, [loadCatalog]);

  async function createShelf(input: CreateShelfRequest) {
    setIsCreatingShelf(true);

    try {
      await libraryGateway.createShelf(input);
      setRefreshVersion((current) => current + 1);
      setError(null);
    } finally {
      setIsCreatingShelf(false);
    }
  }

  async function addFavoriteBook(bookId: string) {
    setFavoriteBookPending(bookId, true);

    try {
      await libraryGateway.addFavoriteBook(bookId);
      setRefreshVersion((current) => current + 1);
    } catch (favoriteError) {
      setError(getErrorMessage(favoriteError, messages.library.favoriteUpdateFailed));
    } finally {
      setFavoriteBookPending(bookId, false);
    }
  }

  async function removeFavoriteBook(bookId: string) {
    setFavoriteBookPending(bookId, true);

    try {
      await libraryGateway.removeFavoriteBook(bookId);
      setRefreshVersion((current) => current + 1);
    } catch (favoriteError) {
      setError(getErrorMessage(favoriteError, messages.library.favoriteUpdateFailed));
    } finally {
      setFavoriteBookPending(bookId, false);
    }
  }

  function setFavoriteBookPending(bookId: string, isPending: boolean) {
    setPendingFavoriteBookIds((current) => {
      const nextPendingBookIds = new Set(current);

      if (isPending) {
        nextPendingBookIds.add(bookId);
      } else {
        nextPendingBookIds.delete(bookId);
      }

      return nextPendingBookIds;
    });
  }

  async function updateShelf(shelfId: string, input: UpdateShelfRequest) {
    setIsUpdatingShelf(true);

    try {
      await libraryGateway.updateShelf(shelfId, input);
      setRefreshVersion((current) => current + 1);
      setError(null);
    } finally {
      setIsUpdatingShelf(false);
    }
  }

  async function deleteShelf(shelfId: string) {
    setIsDeletingShelf(true);

    try {
      await libraryGateway.deleteShelf(shelfId);
      setRefreshVersion((current) => current + 1);
      setError(null);
    } finally {
      setIsDeletingShelf(false);
    }
  }

  async function deleteBook(bookId: string, options: {deleteSourceFiles: boolean}) {
    setDeletingBookId(bookId);

    try {
      await libraryGateway.deleteBook(bookId, options);
      setRefreshVersion((current) => current + 1);
      setError(null);
    } finally {
      setDeletingBookId(null);
    }
  }

  async function scanShelf(shelfId: string): Promise<ScanShelfResult> {
    const results = await scanShelves([shelfId]);
    return results[0];
  }

  async function scanShelves(shelfIds: string[]) {
    if (shelfIds.length === 0) {
      return [] as ScanShelfResult[];
    }

    setIsScanningShelves(true);
    const results: ScanShelfResult[] = [];
    let failedShelfCount = 0;

    try {
      for (const shelfId of shelfIds) {
        setActiveScanShelfId(shelfId);
        results.push(await libraryGateway.scanShelf(shelfId, {notify: shelfIds.length === 1}));
      }

      if (shelfIds.length > 1) {
        void createShelfScanSummaryNotification(shelfIds.length, results, failedShelfCount);
      }

      setRefreshVersion((current) => current + 1);
      setError(null);
      return results;
    } catch (scanError) {
      if (shelfIds.length > 1) {
        failedShelfCount = shelfIds.length - results.length;
        void createShelfScanSummaryNotification(shelfIds.length, results, failedShelfCount);
      }

      setRefreshVersion((current) => current + 1);
      setError(null);
      throw scanError;
    } finally {
      setActiveScanShelfId(null);
      setIsScanningShelves(false);
    }
  }

  return {
    activeScanShelfId,
    addFavoriteBook,
    createShelf,
    deleteBook,
    deleteShelf,
    deletingBookId,
    error,
    isCreatingShelf,
    isDeletingShelf,
    isLoading: false,
    isScanningShelves,
    isUpdatingShelf,
    pendingFavoriteBookIds,
    refreshCatalog: loadCatalog,
    refreshVersion,
    retryLoad: loadCatalog,
    removeFavoriteBook,
    scanShelf,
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
    // Scan results remain authoritative even if the notification inbox update fails.
  }
}

function summarizeScanResults(results: ScanShelfResult[]) {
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

function getErrorMessage(error: unknown, fallbackMessage: string) {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  return fallbackMessage;
}
