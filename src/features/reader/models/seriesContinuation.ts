import type {NextSeriesBook} from '@shared/library/bookNavigation.js';

export function bookProgressPercent(book: NextSeriesBook) {
  return book.progress ? Math.round(book.progress.bookProgress * 100) : null;
}

export function resumeChapter(book: NextSeriesBook) {
  return book.isCompleted ? null : book.progress?.chapterId ?? null;
}

export function sameContinuation(a: NextSeriesBook, b: NextSeriesBook) {
  return a.id === b.id && a.contentRevision === b.contentRevision &&
    a.sourceRevision === b.sourceRevision && a.isCompleted === b.isCompleted &&
    a.progress?.updatedAt === b.progress?.updatedAt && a.title === b.title &&
    a.resumeChapterTitle === b.resumeChapterTitle &&
    a.volume?.number === b.volume?.number && a.volume?.subtitle === b.volume?.subtitle;
}

// Keep the speculative request separate from the active reader's cache until confirmation.
export function prepareContinuation<T>(load: (signal: AbortSignal) => Promise<T>) {
  const controller = new AbortController();
  let request: Promise<T> | undefined;
  function acquire() {
    request ??= load(controller.signal).catch((error: unknown) => {
      request = undefined;
      throw error;
    });
    return request;
  }
  return {
    signal: controller.signal,
    cancel: () => controller.abort(),
    warm: () => { void acquire().catch(() => undefined); },
    acquire,
  };
}
