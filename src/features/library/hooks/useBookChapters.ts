import {useCallback} from 'react';

import {getBookChaptersRouteCacheKey} from '@/app/router/catalogRouteCache';
import type {BookChaptersPayload} from '@/features/library/models/types';
import {useCachedRouteData} from '@/hooks/useCachedRouteData';
import {libraryGateway} from '@/services/library/libraryGateway';

interface UseBookChaptersOptions {
  bookId: string;
  enabled: boolean;
  loadFailedMessage: string;
  refreshVersion: number;
}

export function useBookChapters({
  bookId,
  enabled,
  loadFailedMessage,
  refreshVersion,
}: UseBookChaptersOptions) {
  const loadChapters = useCallback(
    () => libraryGateway.getBookChapters(bookId),
    [bookId],
  );
  const resolveErrorMessage = useCallback(
    (error: unknown) => getErrorMessage(error, loadFailedMessage),
    [loadFailedMessage],
  );
  const routeData = useCachedRouteData<BookChaptersPayload>({
    cacheKey: getBookChaptersRouteCacheKey(bookId),
    enabled,
    getErrorMessage: resolveErrorMessage,
    load: loadChapters,
    refreshVersion,
  });

  return {
    chapters: routeData.data?.chapters ?? [],
    series: routeData.data?.series ?? [],
    navigation: routeData.data?.navigation,
    currentVolumeId: routeData.data?.currentVolumeId,
    error: routeData.error,
    isLoading: routeData.isLoading,
    retry: routeData.retry,
  };
}

function getErrorMessage(error: unknown, fallbackMessage: string) {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  return fallbackMessage;
}
