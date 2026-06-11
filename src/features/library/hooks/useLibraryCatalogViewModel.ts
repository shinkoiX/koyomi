import {useCallback, useEffect, useRef, useState} from 'react';

import type {CreateShelfRequest, LibraryBook, LibraryCatalog, ScanShelfResult, UpdateShelfRequest} from '../models/types';

import {libraryGateway} from '@/services/library/libraryGateway';
import {toAuthenticatedEventSourceUrl} from '@/features/auth/models/authSession';
import {messages} from '@/i18n';

export function useLibraryCatalogViewModel() {
  const [catalog, setCatalog] = useState<LibraryCatalog | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isCreatingShelf, setIsCreatingShelf] = useState(false);
  const [isDeletingShelf, setIsDeletingShelf] = useState(false);
  const [isScanningShelves, setIsScanningShelves] = useState(false);
  const [isUpdatingShelf, setIsUpdatingShelf] = useState(false);
  const [deletingBookId, setDeletingBookId] = useState<string | null>(null);
  const [pendingFavoriteBookIds, setPendingFavoriteBookIds] = useState<ReadonlySet<string>>(() => new Set());
  const [activeScanShelfId, setActiveScanShelfId] = useState<string | null>(null);
  const catalogRefreshTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingFavoriteBookIdsRef = useRef(new Set<string>());

  const loadCatalog = useCallback(async () => {
    try {
      setError(null);
      const nextCatalog = await libraryGateway.getCatalog();
      setCatalog(nextCatalog);
    } catch (loadError) {
      setError(getErrorMessage(loadError, messages.library.loadFailed));
    }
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
      const nextCatalog = await libraryGateway.getCatalog();
      setCatalog(nextCatalog);
      setError(null);
    } finally {
      setIsCreatingShelf(false);
    }
  }

  async function addFavoriteBook(bookId: string) {
    await updateFavoriteBookOptimistically(bookId, true);
  }

  async function removeFavoriteBook(bookId: string) {
    await updateFavoriteBookOptimistically(bookId, false);
  }

  async function updateFavoriteBookOptimistically(bookId: string, isFavorite: boolean) {
    if (pendingFavoriteBookIdsRef.current.has(bookId)) {
      return;
    }

    setFavoriteBookPending(bookId, true);
    setError(null);
    setCatalog((currentCatalog) => (
      currentCatalog
        ? applyFavoriteBookUpdate(currentCatalog, bookId, isFavorite)
        : currentCatalog
    ));

    try {
      if (isFavorite) {
        await libraryGateway.addFavoriteBook(bookId);
      } else {
        await libraryGateway.removeFavoriteBook(bookId);
      }
    } catch (favoriteError) {
      setCatalog((currentCatalog) => (
        currentCatalog
          ? applyFavoriteBookUpdate(currentCatalog, bookId, !isFavorite)
          : currentCatalog
      ));
      setError(getErrorMessage(favoriteError, messages.library.favoriteUpdateFailed));
    } finally {
      setFavoriteBookPending(bookId, false);
    }
  }

  function setFavoriteBookPending(bookId: string, isPending: boolean) {
    const nextPendingBookIds = new Set(pendingFavoriteBookIdsRef.current);

    if (isPending) {
      nextPendingBookIds.add(bookId);
    } else {
      nextPendingBookIds.delete(bookId);
    }

    pendingFavoriteBookIdsRef.current = nextPendingBookIds;
    setPendingFavoriteBookIds(nextPendingBookIds);
  }

  async function updateShelf(shelfId: string, input: UpdateShelfRequest) {
    setIsUpdatingShelf(true);

    try {
      await libraryGateway.updateShelf(shelfId, input);
      const nextCatalog = await libraryGateway.getCatalog();
      setCatalog(nextCatalog);
      setError(null);
    } finally {
      setIsUpdatingShelf(false);
    }
  }

  async function deleteShelf(shelfId: string) {
    setIsDeletingShelf(true);

    try {
      await libraryGateway.deleteShelf(shelfId);
      const nextCatalog = await libraryGateway.getCatalog();
      setCatalog(nextCatalog);
      setError(null);
    } finally {
      setIsDeletingShelf(false);
    }
  }

  async function deleteBook(bookId: string, options: {deleteSourceFiles: boolean}) {
    setDeletingBookId(bookId);

    try {
      await libraryGateway.deleteBook(bookId, options);
      const nextCatalog = await libraryGateway.getCatalog();
      setCatalog(nextCatalog);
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

      const nextCatalog = await libraryGateway.getCatalog();
      setCatalog(nextCatalog);
      setError(null);
      return results;
    } catch (scanError) {
      if (shelfIds.length > 1) {
        failedShelfCount = shelfIds.length - results.length;
        void createShelfScanSummaryNotification(shelfIds.length, results, failedShelfCount);
      }

      const nextCatalog = await libraryGateway.getCatalog();
      setCatalog(nextCatalog);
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
    catalog,
    createShelf,
    deleteBook,
    deleteShelf,
    deletingBookId,
    error,
    isCreatingShelf,
    isDeletingShelf,
    isLoading: catalog === null && error === null,
    isScanningShelves,
    isUpdatingShelf,
    pendingFavoriteBookIds,
    refreshCatalog: loadCatalog,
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

function applyFavoriteBookUpdate(catalog: LibraryCatalog, bookId: string, isFavorite: boolean): LibraryCatalog {
  return isFavorite
    ? addFavoriteBookToCatalog(catalog, bookId)
    : removeFavoriteBookFromCatalog(catalog, bookId);
}

function addFavoriteBookToCatalog(catalog: LibraryCatalog, bookId: string): LibraryCatalog {
  const catalogBook = findCatalogBookEntry(catalog, bookId);

  if (!catalogBook) {
    return catalog;
  }

  const favoriteBooks = catalog.favoriteBooksByShelfId[catalogBook.shelfId] ?? [];

  if (favoriteBooks.some((book) => book.id === bookId)) {
    return catalog;
  }

  return {
    ...catalog,
    favoriteBooksByShelfId: {
      ...catalog.favoriteBooksByShelfId,
      [catalogBook.shelfId]: [catalogBook.book, ...favoriteBooks],
    },
  };
}

function removeFavoriteBookFromCatalog(catalog: LibraryCatalog, bookId: string): LibraryCatalog {
  let changed = false;
  const favoriteBooksByShelfId = Object.fromEntries(
    Object.entries(catalog.favoriteBooksByShelfId).map(([shelfId, books]) => {
      const nextBooks = books.filter((book) => book.id !== bookId);

      if (nextBooks.length !== books.length) {
        changed = true;
      }

      return [shelfId, nextBooks];
    }),
  );

  return changed
    ? {...catalog, favoriteBooksByShelfId}
    : catalog;
}

function findCatalogBookEntry(catalog: LibraryCatalog, bookId: string): {book: LibraryBook; shelfId: string} | null {
  for (const [shelfId, books] of Object.entries(catalog.shelfBooksByShelfId)) {
    const book = books.find((candidate) => candidate.id === bookId);

    if (book) {
      return {book, shelfId};
    }
  }

  return null;
}

function getErrorMessage(error: unknown, fallbackMessage: string) {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  return fallbackMessage;
}
