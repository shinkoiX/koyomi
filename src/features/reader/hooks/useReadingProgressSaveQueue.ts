import {useMemo, useRef} from 'react';

import type {ReadingProgress, UpdateReadingProgressRequest} from '@/features/library/models/types';
import {
  createReadingProgressSaveQueue,
  type ReadingProgressSaveQueue,
} from '@/features/reader/models/readingProgressSaveQueue';
import {libraryGateway} from '@/services/library/libraryGateway';

interface ReadingProgressSaveRequest {
  bookId: string;
  progress: UpdateReadingProgressRequest;
}

export function useReadingProgressSaveQueue() {
  const queueRef = useRef<ReadingProgressSaveQueue<ReadingProgressSaveRequest> | null>(null);
  const progressVersionsRef = useRef(new Map<string, string | null>());

  if (!queueRef.current) {
    queueRef.current = createReadingProgressSaveQueue(async ({bookId, progress}) => {
      if (!progressVersionsRef.current.has(bookId)) {
        const serverProgress = await libraryGateway.refreshReadingProgress(bookId);
        setProgressVersion(bookId, serverProgress?.updatedAt ?? null);
      }
      const expectedUpdatedAt = progressVersionsRef.current.get(bookId) ?? null;
      const savedProgress = await libraryGateway.updateReadingProgress(
        bookId,
        {...progress, expectedUpdatedAt},
      );
      setProgressVersion(bookId, savedProgress.updatedAt);
    });
  }

  return useMemo(() => ({
    enqueue: queueRef.current!.enqueue,
    setServerProgress(bookId: string, progress: ReadingProgress | null) {
      setProgressVersion(bookId, progress?.updatedAt ?? null);
    },
  }), []);

  function setProgressVersion(bookId: string, updatedAt: string | null) {
    if (!progressVersionsRef.current.has(bookId)) {
      progressVersionsRef.current.set(bookId, updatedAt);
      return;
    }

    const currentUpdatedAt = progressVersionsRef.current.get(bookId)!;

    if (updatedAt !== null && (currentUpdatedAt === null || updatedAt > currentUpdatedAt)) {
      progressVersionsRef.current.set(bookId, updatedAt);
    }
  }
}
