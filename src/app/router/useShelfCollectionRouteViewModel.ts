import {useEffect, useState} from 'react';

import {ApiError} from '@/services/http/apiClient';
import {libraryGateway} from '@/services/library/libraryGateway';
import type {ShelfCollectionDetail} from '@/features/library/models/types';
import {messages} from '@/i18n';

interface ShelfCollectionRouteViewModelInput {
  collectionId: string;
  isShelfAvailable: boolean;
  refreshVersion: number;
  shelfId: string;
}

export function useShelfCollectionRouteViewModel({
  collectionId,
  isShelfAvailable,
  refreshVersion,
  shelfId,
}: ShelfCollectionRouteViewModelInput) {
  const routeKey = toCollectionRouteKey(shelfId, collectionId);
  const [routeState, setRouteState] = useState<CollectionRouteState>(() => {
    const cachedCollection = libraryGateway.peekShelfCollectionDetail(shelfId, collectionId);

    return {
      collection: cachedCollection,
      error: null,
      isLoading: cachedCollection === null,
      isNotFound: false,
      routeKey,
    };
  });
  const [retryKey, setRetryKey] = useState(0);
  const currentRouteState = routeState.routeKey === routeKey
    ? routeState
    : createLoadingRouteState(routeKey);

  useEffect(() => {
    if (!isShelfAvailable) {
      return;
    }

    const cachedCollection = retryKey === 0 && refreshVersion === 0
      ? libraryGateway.peekShelfCollectionDetail(shelfId, collectionId)
      : null;

    if (cachedCollection) {
      setRouteState({
        collection: cachedCollection,
        error: null,
        isLoading: false,
        isNotFound: false,
        routeKey,
      });
    }

    let isCancelled = false;

    async function loadCollectionDetail() {
      setRouteState((current) => ({
        collection: current.routeKey === routeKey
          ? current.collection
          : cachedCollection,
        error: null,
        isLoading: current.routeKey !== routeKey
          ? cachedCollection === null
          : current.collection === null,
        isNotFound: false,
        routeKey,
      }));

      try {
        const detail = await libraryGateway.getShelfCollectionDetail(shelfId, collectionId, {
          force: retryKey > 0 || refreshVersion > 0,
        });

        if (!isCancelled) {
          setRouteState({
            collection: detail,
            error: null,
            isLoading: false,
            isNotFound: false,
            routeKey,
          });
        }
      } catch (loadError) {
        if (isCancelled) {
          return;
        }

        if (loadError instanceof ApiError && loadError.status === 404) {
          setRouteState({
            collection: null,
            error: null,
            isLoading: false,
            isNotFound: true,
            routeKey,
          });
          return;
        }

        setRouteState((current) => ({
          collection: current.routeKey === routeKey ? current.collection : null,
          error: getErrorMessage(loadError),
          isLoading: false,
          isNotFound: false,
          routeKey,
        }));
      }
    }

    void loadCollectionDetail();

    return () => {
      isCancelled = true;
    };
  }, [collectionId, isShelfAvailable, refreshVersion, retryKey, routeKey, shelfId]);

  return {
    ...currentRouteState,
    retry: () => setRetryKey((current) => current + 1),
  };
}

interface CollectionRouteState {
  collection: ShelfCollectionDetail | null;
  error: string | null;
  isLoading: boolean;
  isNotFound: boolean;
  routeKey: string;
}

function createLoadingRouteState(routeKey: string): CollectionRouteState {
  return {
    collection: null,
    error: null,
    isLoading: true,
    isNotFound: false,
    routeKey,
  };
}

function toCollectionRouteKey(shelfId: string, collectionId: string) {
  return JSON.stringify([shelfId, collectionId]);
}

function getErrorMessage(error: unknown) {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  return messages.common.requestFailed;
}
