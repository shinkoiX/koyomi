import {useEffect, useState} from 'react';

import type {BookChapter} from '@/features/library/models/types';
import {libraryGateway} from '@/services/library/libraryGateway';

const bookChaptersCacheTtlMs = 5 * 60 * 1000;
const bookChaptersCache = new Map<string, CachedBookChapters>();

interface UseBookChaptersOptions {
  bookId: string;
  enabled: boolean;
  loadFailedMessage: string;
}

interface CachedBookChapters {
  chapters: BookChapter[];
  cachedAt: number;
}

export function useBookChapters({bookId, enabled, loadFailedMessage}: UseBookChaptersOptions) {
  const [chapters, setChapters] = useState<BookChapter[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    if (!enabled) {
      setChapters([]);
      setError(null);
      setIsLoading(false);
      return;
    }

    let isCancelled = false;
    const cachedEntry = getCachedBookChapters(bookId);

    if (cachedEntry) {
      setChapters(cachedEntry.chapters);
      setError(null);
      setIsLoading(false);
      return;
    }

    async function loadChapters() {
      setIsLoading(true);
      setError(null);

      try {
        const payload = await libraryGateway.getBookChapters(bookId);

        if (isCancelled) {
          return;
        }

        bookChaptersCache.set(bookId, {
          cachedAt: Date.now(),
          chapters: payload.chapters,
        });
        setChapters(payload.chapters);
      } catch (loadError) {
        if (isCancelled) {
          return;
        }

        setChapters([]);
        setError(getErrorMessage(loadError, loadFailedMessage));
      } finally {
        if (!isCancelled) {
          setIsLoading(false);
        }
      }
    }

    void loadChapters();

    return () => {
      isCancelled = true;
    };
  }, [bookId, enabled, loadFailedMessage, retryKey]);

  return {
    chapters,
    error,
    isLoading,
    retry: () => {
      bookChaptersCache.delete(bookId);
      setRetryKey((current) => current + 1);
    },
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
