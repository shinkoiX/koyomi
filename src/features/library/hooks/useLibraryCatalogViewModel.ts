import {useEffect, useState} from 'react';

import type {CreateShelfRequest, LibraryCatalog, UpdateShelfRequest} from '../models/types';

import {libraryGateway} from '@/services/library/libraryGateway';

export function useLibraryCatalogViewModel() {
  const [catalog, setCatalog] = useState<LibraryCatalog | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isCreatingShelf, setIsCreatingShelf] = useState(false);
  const [isDeletingShelf, setIsDeletingShelf] = useState(false);
  const [isUpdatingShelf, setIsUpdatingShelf] = useState(false);

  useEffect(() => {
    void loadCatalog();
  }, []);

  async function loadCatalog() {
    try {
      setError(null);
      const nextCatalog = await libraryGateway.getCatalog();
      setCatalog(nextCatalog);
    } catch (loadError) {
      setError(getErrorMessage(loadError, 'Failed to load the library.'));
    }
  }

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

  return {
    catalog,
    createShelf,
    deleteShelf,
    error,
    isCreatingShelf,
    isDeletingShelf,
    isLoading: catalog === null && error === null,
    isUpdatingShelf,
    retryLoad: loadCatalog,
    updateShelf,
  };
}

function getErrorMessage(error: unknown, fallbackMessage: string) {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  return fallbackMessage;
}
