import {useCallback, useEffect, useState} from 'react';

import type {CreateShelfRequest, LibraryCatalog, ScanShelfResult, UpdateShelfRequest} from '../models/types';

import {libraryGateway} from '@/services/library/libraryGateway';

export function useLibraryCatalogViewModel() {
  const [catalog, setCatalog] = useState<LibraryCatalog | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isCreatingShelf, setIsCreatingShelf] = useState(false);
  const [isDeletingShelf, setIsDeletingShelf] = useState(false);
  const [isScanningShelves, setIsScanningShelves] = useState(false);
  const [isUpdatingShelf, setIsUpdatingShelf] = useState(false);
  const [activeScanShelfId, setActiveScanShelfId] = useState<string | null>(null);

  const loadCatalog = useCallback(async () => {
    try {
      setError(null);
      const nextCatalog = await libraryGateway.getCatalog();
      setCatalog(nextCatalog);
    } catch (loadError) {
      setError(getErrorMessage(loadError, 'Failed to load the library.'));
    }
  }, []);

  useEffect(() => {
    void loadCatalog();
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
    await libraryGateway.addFavoriteBook(bookId);
    const nextCatalog = await libraryGateway.getCatalog();
    setCatalog(nextCatalog);
    setError(null);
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

    try {
      for (const shelfId of shelfIds) {
        setActiveScanShelfId(shelfId);
        results.push(await libraryGateway.scanShelf(shelfId));
      }

      const nextCatalog = await libraryGateway.getCatalog();
      setCatalog(nextCatalog);
      setError(null);
      return results;
    } catch (scanError) {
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
    deleteShelf,
    error,
    isCreatingShelf,
    isDeletingShelf,
    isLoading: catalog === null && error === null,
    isScanningShelves,
    isUpdatingShelf,
    retryLoad: loadCatalog,
    scanShelf,
    scanShelves,
    updateShelf,
  };
}

function getErrorMessage(error: unknown, fallbackMessage: string) {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  return fallbackMessage;
}
