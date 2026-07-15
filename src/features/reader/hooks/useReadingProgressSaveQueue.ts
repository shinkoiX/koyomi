import {useRef} from 'react';

import type {UpdateReadingProgressRequest} from '@/features/library/models/types';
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

  if (!queueRef.current) {
    queueRef.current = createReadingProgressSaveQueue(({bookId, progress}) => (
      libraryGateway.updateReadingProgress(bookId, progress)
    ));
  }

  return queueRef.current;
}
