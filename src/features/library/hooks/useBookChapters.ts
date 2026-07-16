import {useCallback} from 'react';

import type {BookChapter} from '@/features/library/models/types';
import {useCachedRouteData} from '@/hooks/useCachedRouteData';
import {getBookChaptersRouteCacheKey} from '@/services/library/catalogRouteCache';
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
    async () => (await libraryGateway.getBookChapters(bookId)).chapters,
    [bookId],
  );
  const resolveErrorMessage = useCallback(
    (error: unknown) => getErrorMessage(error, loadFailedMessage),
    [loadFailedMessage],
  );
  const routeData = useCachedRouteData<BookChapter[]>({
    cacheKey: getBookChaptersRouteCacheKey(bookId),
    dependencies: [bookId, refreshVersion],
    enabled,
    getErrorMessage: resolveErrorMessage,
    load: loadChapters,
  });

  return {
    chapters: routeData.data ?? [],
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
