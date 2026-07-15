import {useEffect, useState} from 'react';

import type {BookChapter} from '@/features/library/models/types';
import {libraryGateway} from '@/services/library/libraryGateway';

const bookChaptersCacheTtlMs = 5 * 60 * 1000;
const bookChaptersCache = new Map<string, CachedBookChapters>();

interface UseBookChaptersOptions {
  bookId: string;
  enabled: boolean;
  loadFailedMessage: string;
  refreshVersion: number;
}

interface CachedBookChapters {
  chapters: BookChapter[];
  cachedAt: number;
  refreshVersion: number;
}

interface BookChaptersState {
  bookId: string;
  chapters: BookChapter[];
  error: string | null;
  isLoading: boolean;
}

export function useBookChapters({
  bookId,
  enabled,
  loadFailedMessage,
  refreshVersion,
}: UseBookChaptersOptions) {
  const [state, setState] = useState<BookChaptersState>(() => createInitialState(bookId));
  const [retryKey, setRetryKey] = useState(0);
  const currentState = state.bookId === bookId ? state : createInitialState(bookId);

  useEffect(() => {
    if (!enabled) {
      setState({bookId, chapters: [], error: null, isLoading: false});
      return;
    }

    let isCancelled = false;
    const cachedEntry = getCachedBookChapters(bookId);

    if (retryKey === 0 && cachedEntry?.refreshVersion === refreshVersion) {
      setState({bookId, chapters: cachedEntry.chapters, error: null, isLoading: false});
      return;
    }

    async function loadChapters() {
      setState((current) => {
        const retainedChapters = current.bookId === bookId
          ? current.chapters
          : cachedEntry?.chapters ?? [];

        return {
          bookId,
          chapters: retainedChapters,
          error: null,
          isLoading: retainedChapters.length === 0,
        };
      });

      try {
        const payload = await libraryGateway.getBookChapters(bookId);

        if (isCancelled) {
          return;
        }

        bookChaptersCache.set(bookId, {
          cachedAt: Date.now(),
          chapters: payload.chapters,
          refreshVersion,
        });
        setState({bookId, chapters: payload.chapters, error: null, isLoading: false});
      } catch (loadError) {
        if (isCancelled) {
          return;
        }

        setState((current) => ({
          bookId,
          chapters: current.bookId === bookId ? current.chapters : [],
          error: getErrorMessage(loadError, loadFailedMessage),
          isLoading: false,
        }));
      }
    }

    void loadChapters();

    return () => {
      isCancelled = true;
    };
  }, [bookId, enabled, loadFailedMessage, refreshVersion, retryKey]);

  return {
    ...currentState,
    retry: () => {
      bookChaptersCache.delete(bookId);
      setRetryKey((current) => current + 1);
    },
  };
}

function createInitialState(bookId: string): BookChaptersState {
  const cachedEntry = getCachedBookChapters(bookId);

  return {
    bookId,
    chapters: cachedEntry?.chapters ?? [],
    error: null,
    isLoading: cachedEntry === null,
  };
}

function getCachedBookChapters(bookId: string) {
  const cachedEntry = bookChaptersCache.get(bookId);

  if (!cachedEntry) {
    return null;
  }

  if (Date.now() - cachedEntry.cachedAt > bookChaptersCacheTtlMs) {
    bookChaptersCache.delete(bookId);
    return null;
  }

  return cachedEntry;
}

function getErrorMessage(error: unknown, fallbackMessage: string) {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  return fallbackMessage;
}
