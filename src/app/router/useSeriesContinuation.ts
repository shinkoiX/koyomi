import {useEffect, useRef, useState} from 'react';
import type {NextSeriesBook} from '@shared/library/bookNavigation.js';
import type {LibraryBook} from '@/features/library/models/types';
import {prepareContinuation, sameContinuation} from '@/features/reader/models/seriesContinuation';
import {messages} from '@/i18n';
import {libraryGateway} from '@/services/library/libraryGateway';
import {writeRouteDataCache} from '@/services/library/routeDataCache';
import {getBookDetailRouteCacheKey} from './catalogRouteCache';
import {loadContinuation, type SeriesContinuationDirection} from './loadContinuation';

interface Source {
  atStart: boolean;
  atEnd: boolean;
  revision: string;
  canPreload: boolean;
  flushProgress: () => void;
  finishBook: () => Promise<boolean> | undefined;
}

interface PromptState {
  book: NextSeriesBook;
  direction: SeriesContinuationDirection;
}

function prepare(book: LibraryBook, target: NextSeriesBook) {
  return prepareContinuation((signal) => loadContinuation(book, target, signal));
}

export function useSeriesContinuation(
  book: LibraryBook | null,
  source: Source | null,
  onOpen: (target: NextSeriesBook) => void,
  refreshVersion: number,
) {
  const bookId = book?.id;
  const revision = source?.revision;
  const atStart = source?.atStart ?? false;
  const atEnd = source?.atEnd ?? false;
  const [next, setNext] = useState<NextSeriesBook | null>(null);
  const [previous, setPrevious] = useState<NextSeriesBook | null>(null);
  const [prompt, setPrompt] = useState<PromptState | null>(null);
  const [pending, setPending] = useState(false);
  const [changed, setChanged] = useState(false);
  const [error, setError] = useState('');
  const prepared = useRef<ReturnType<typeof prepare> | null>(null);

  useEffect(() => {
    if (!bookId || !revision || !atEnd) {
      setNext(null);
      return;
    }
    const controller = new AbortController();
    void libraryGateway.getNextSeriesBook(bookId, controller.signal).then((result) => {
      if (!controller.signal.aborted) setNext(result?.sourceRevision === revision ? result : null);
    }).catch(() => undefined);
    return () => controller.abort();
  }, [atEnd, bookId, revision, refreshVersion]);

  useEffect(() => {
    if (!bookId || !revision || !atStart) {
      setPrevious(null);
      return;
    }
    const controller = new AbortController();
    void libraryGateway.getPreviousSeriesBook(bookId, controller.signal).then((result) => {
      if (!controller.signal.aborted) setPrevious(result?.sourceRevision === revision ? result : null);
    }).catch(() => undefined);
    return () => controller.abort();
  }, [atStart, bookId, revision, refreshVersion]);

  // Catalog notifications also fire for progress saves. Keep a valid prompt open across those refreshes.
  useEffect(() => () => {
    prepared.current?.cancel();
    prepared.current = null;
    setNext(null);
    setPrevious(null);
    setPrompt(null);
    setPending(false);
  }, [bookId, revision]);

  useEffect(() => {
    if (!prompt) return;
    const currentCandidate = prompt.direction === 'next' ? next : previous;
    if (!currentCandidate || !sameContinuation(prompt.book, currentCandidate)) {
      prepared.current?.cancel();
      prepared.current = null;
      setChanged(true);
      setError(
        prompt.direction === 'next'
          ? messages.reader.continuationUnavailable
          : messages.reader.previousContinuationUnavailable,
      );
      setPending(false);
    }
  }, [next, previous, prompt]);

  function dismiss() {
    prepared.current?.cancel();
    prepared.current = null;
    setPrompt(null);
    setPending(false);
    setError('');
  }

  function ask(direction: SeriesContinuationDirection) {
    const candidate = direction === 'next' ? next : previous;
    if (!book || !source || !candidate || prompt || prepared.current) return;
    const request = prepare(book, candidate);
    prepared.current = request;
    setChanged(false);
    setPrompt({book: candidate, direction});
    setError('');
    const connection = (navigator as Navigator & {connection?: {saveData?: boolean}}).connection;
    if (source.canPreload && navigator.onLine && !connection?.saveData) request.warm();
  }

  async function confirm() {
    const request = prepared.current;
    if (!book || !source || !prompt || !request || pending) return;
    const {book: promptBook, direction} = prompt;
    setPending(true);
    setError('');
    try {
      const candidate = direction === 'next'
        ? await libraryGateway.getNextSeriesBook(book.id, request.signal)
        : await libraryGateway.getPreviousSeriesBook(book.id, request.signal);
      if (request.signal.aborted) return;
      if (!candidate || !sameContinuation(promptBook, candidate)) {
        if (direction === 'next') {
          setNext(candidate?.sourceRevision === revision ? candidate : null);
        } else {
          setPrevious(candidate?.sourceRevision === revision ? candidate : null);
        }
        return;
      }
      const [content, detail] = await Promise.all([request.acquire(), libraryGateway.getBookDetail(promptBook.id)]);
      if (request.signal.aborted) return;
      if (content.revision !== candidate.contentRevision) {
        if (direction === 'next') setNext(null);
        else setPrevious(null);
        return;
      }
      if (direction === 'next') {
        const saved = await source.finishBook();
        if (request.signal.aborted) return;
        if (!saved) {
          setError(messages.reader.continuationSaveFailed);
          return;
        }
      } else {
        source.flushProgress();
      }
      writeRouteDataCache(getBookDetailRouteCacheKey(candidate.id), detail);
      content.commit();
      onOpen(candidate);
    } catch {
      if (!request.signal.aborted) {
        setError(
          direction === 'next'
            ? messages.reader.continuationOpenFailed
            : messages.reader.previousContinuationOpenFailed,
        );
      }
    } finally {
      if (!request.signal.aborted) setPending(false);
    }
  }

  return {
    onBookEnd: source && atEnd && next ? () => ask('next') : undefined,
    onBookStart: source && atStart && previous ? () => ask('previous') : undefined,
    dialog: prompt && {
      book: prompt.book,
      direction: prompt.direction,
      pending,
      error,
      dismiss,
      confirm: changed ? undefined : confirm,
    },
  };
}
