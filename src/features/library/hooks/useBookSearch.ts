import {useCallback, useEffect, useRef, useState} from 'react';

import type {BookSearchResult} from '@/features/library/models/types';
import {messages} from '@/i18n';
import {libraryGateway} from '@/services/library/libraryGateway';

const defaultMinimumQueryLength = 2;
const defaultDebounceMs = 250;
const defaultResultLimit = 8;

interface UseBookSearchOptions {
  isEnabled?: boolean;
  minimumQueryLength?: number;
  debounceMs?: number;
  resultLimit?: number;
}

export function useBookSearch({
  debounceMs = defaultDebounceMs,
  isEnabled = true,
  minimumQueryLength = defaultMinimumQueryLength,
  resultLimit = defaultResultLimit,
}: UseBookSearchOptions = {}) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<BookSearchResult[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestIdRef = useRef(0);
  const trimmedQuery = query.trim();
  const canSearch = isEnabled && trimmedQuery.length >= minimumQueryLength;

  useEffect(() => {
    if (!canSearch) {
      requestIdRef.current += 1;
      setResults([]);
      setIsLoading(false);
      setError(null);
      return;
    }

    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;
    setResults([]);
    setIsLoading(true);
    setError(null);

    const timeoutId = window.setTimeout(() => {
      void libraryGateway
        .searchBooks(trimmedQuery, {limit: resultLimit})
        .then((nextResults) => {
          if (requestIdRef.current !== requestId) {
            return;
          }

          setResults(nextResults);
        })
        .catch(() => {
          if (requestIdRef.current !== requestId) {
            return;
          }

          setResults([]);
          setError(messages.header.searchFailed);
        })
        .finally(() => {
          if (requestIdRef.current === requestId) {
            setIsLoading(false);
          }
        });
    }, debounceMs);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [canSearch, debounceMs, resultLimit, trimmedQuery]);

  const reset = useCallback(() => {
    requestIdRef.current += 1;
    setQuery('');
    setResults([]);
    setIsLoading(false);
    setError(null);
  }, []);

  return {
    canSearch,
    error,
    isLoading,
    query,
    reset,
    results,
    setQuery,
    trimmedQuery,
  };
}
