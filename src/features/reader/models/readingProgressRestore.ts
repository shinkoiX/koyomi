import type {ReaderBookPayload, ReadingProgress} from '@/features/library/models/types';

export type ReadingProgressRestoreDecision = 'apply' | 'discard' | 'wait';

export function getReadingProgressRestoreDecision(
  progress: ReadingProgress,
  readerData: ReaderBookPayload | null,
): ReadingProgressRestoreDecision {
  if (!readerData) {
    return 'wait';
  }

  if (progress.contentRevision !== readerData.contentRevision) {
    return 'discard';
  }

  if (!readerData.chapters.some((chapter) => chapter.id === progress.chapterId)) {
    return 'discard';
  }

  return readerData.selectedChapterId === progress.chapterId ? 'apply' : 'wait';
}
