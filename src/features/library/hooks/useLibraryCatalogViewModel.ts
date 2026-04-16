import {useEffect, useState} from 'react';

import type {CreateShelfRequest, LibraryCatalog} from '../models/types';

import {libraryGateway} from '@/services/library/libraryGateway';

export function useLibraryCatalogViewModel() {
  const [catalog, setCatalog] = useState<LibraryCatalog | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isCreatingShelf, setIsCreatingShelf] = useState(false);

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

  return {
    catalog,
    createShelf,
    error,
    isCreatingShelf,
    isLoading: catalog === null && error === null,
    retryLoad: loadCatalog,
  };
}

function getErrorMessage(error: unknown, fallbackMessage: string) {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  return fallbackMessage;
}
