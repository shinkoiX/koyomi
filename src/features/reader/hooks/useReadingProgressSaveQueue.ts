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
  const finishing = useRef(false);
  const progressVersionsRef = useRef(new Map<string, string | null>());

  if (!queueRef.current) {
    queueRef.current = createReadingProgressSaveQueue<ReadingProgressSaveRequest>(async ({bookId, progress}) => {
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
    }, (request) => request.bookId);
  }

  return useMemo(() => ({
    enqueue(request: ReadingProgressSaveRequest) {
      if (!finishing.current) void queueRef.current!.enqueue(request);
    },
    async finish(request: ReadingProgressSaveRequest) {
      finishing.current = true;
      const progress = {...request.progress, chapterProgress: 1, bookProgress: 1};
      const saved = await queueRef.current!.enqueue({...request, progress});
      finishing.current = saved;
      return saved;
    },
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
