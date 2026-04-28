import {useEffect, useState} from 'react';

import {ApiError} from '@/services/http/apiClient';
import {libraryGateway} from '@/services/library/libraryGateway';
import type {ShelfCollectionDetail} from '@/features/library/models/types';
import {messages} from '@/i18n';

interface ShelfCollectionRouteViewModelInput {
  collectionId: string;
  isShelfAvailable: boolean;
  shelfId: string;
}

export function useShelfCollectionRouteViewModel({
  collectionId,
  isShelfAvailable,
  shelfId,
}: ShelfCollectionRouteViewModelInput) {
  const [collection, setCollection] = useState<ShelfCollectionDetail | null>(() =>
    libraryGateway.peekShelfCollectionDetail(shelfId, collectionId),
  );
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(() => libraryGateway.peekShelfCollectionDetail(shelfId, collectionId) === null);
  const [isNotFound, setIsNotFound] = useState(false);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    if (!isShelfAvailable) {
      return;
    }

    const cachedCollection = retryKey === 0
      ? libraryGateway.peekShelfCollectionDetail(shelfId, collectionId)
      : null;

    if (cachedCollection) {
      setCollection(cachedCollection);
      setError(null);
      setIsLoading(false);
      setIsNotFound(false);
      return;
    }

    let isCancelled = false;

    async function loadCollectionDetail() {
      setCollection(null);
      setError(null);
      setIsLoading(true);
      setIsNotFound(false);

      try {
        const detail = await libraryGateway.getShelfCollectionDetail(shelfId, collectionId, {
          force: retryKey > 0,
        });

        if (!isCancelled) {
          setCollection(detail);
        }
      } catch (loadError) {
        if (isCancelled) {
          return;
        }

        if (loadError instanceof ApiError && loadError.status === 404) {
          setIsNotFound(true);
          return;
        }

        setError(getErrorMessage(loadError));
      } finally {
        if (!isCancelled) {
          setIsLoading(false);
        }
      }
    }

    void loadCollectionDetail();

    return () => {
      isCancelled = true;
    };
  }, [collectionId, isShelfAvailable, retryKey, shelfId]);

  return {
    collection,
    error,
    isLoading,
    isNotFound,
    retry: () => setRetryKey((current) => current + 1),
  };
}

function getErrorMessage(error: unknown) {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  return messages.common.requestFailed;
}
