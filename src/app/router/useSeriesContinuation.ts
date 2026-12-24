import {useEffect, useRef, useState} from 'react';
import type {NextSeriesBook} from '@shared/library/bookNavigation.js';
import type {LibraryBook} from '@/features/library/models/types';
import {prepareContinuation, sameContinuation} from '@/features/reader/models/seriesContinuation';
import {messages} from '@/i18n';
import {libraryGateway} from '@/services/library/libraryGateway';
import {writeRouteDataCache} from '@/services/library/routeDataCache';
import {getBookDetailRouteCacheKey} from './catalogRouteCache';
import {loadContinuation} from './loadContinuation';

interface Source {
  revision: string;
  canPreload: boolean;
  finishBook: () => Promise<boolean> | undefined;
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
  const [next, setNext] = useState<NextSeriesBook | null>(null);
  const [prompt, setPrompt] = useState<NextSeriesBook | null>(null);
  const [pending, setPending] = useState(false);
  const [changed, setChanged] = useState(false);
  const [error, setError] = useState('');
  const prepared = useRef<ReturnType<typeof prepare> | null>(null);

  useEffect(() => {
    if (!bookId || !revision) return;
    const controller = new AbortController();
    void libraryGateway.getNextSeriesBook(bookId, controller.signal).then((result) => {
      if (!controller.signal.aborted) setNext(result?.sourceRevision === revision ? result : null);
    }).catch(() => undefined);
    return () => controller.abort();
  }, [bookId, revision, refreshVersion]);

  // Catalog notifications also fire for progress saves. Keep a valid prompt open across those refreshes.
  useEffect(() => () => {
    prepared.current?.cancel();
    prepared.current = null;
    setNext(null);
    setPrompt(null);
    setPending(false);
  }, [bookId, revision]);

  useEffect(() => {
    if (prompt && (!next || !sameContinuation(prompt, next))) {
      prepared.current?.cancel();
      prepared.current = null;
      setChanged(true);
      setError(messages.reader.continuationUnavailable);
      setPending(false);
    }
  }, [next, prompt]);

  function dismiss() {
    prepared.current?.cancel();
    prepared.current = null;
    setPrompt(null);
    setPending(false);
    setError('');
  }

  function ask() {
    if (!book || !source || !next || prompt || prepared.current) return;
    const request = prepare(book, next);
    prepared.current = request;
    setChanged(false);
    setPrompt(next);
    setError('');
    const connection = (navigator as Navigator & {connection?: {saveData?: boolean}}).connection;
    if (source.canPreload && navigator.onLine && !connection?.saveData) request.warm();
  }

  async function confirm() {
    const request = prepared.current;
    if (!book || !source || !prompt || !request || pending) return;
    setPending(true);
    setError('');
    try {
      const candidate = await libraryGateway.getNextSeriesBook(book.id, request.signal);
      if (request.signal.aborted) return;
      if (!candidate || !sameContinuation(prompt, candidate)) {
        setNext(candidate?.sourceRevision === revision ? candidate : null);
        return;
      }
      const [content, detail] = await Promise.all([request.acquire(), libraryGateway.getBookDetail(prompt.id)]);
      if (request.signal.aborted) return;
      if (content.revision !== candidate.contentRevision) {
        setNext(null);
        return;
      }
      const saved = await source.finishBook();
      if (request.signal.aborted) return;
      if (!saved) {
        setError(messages.reader.continuationSaveFailed);
        return;
      }
      writeRouteDataCache(getBookDetailRouteCacheKey(candidate.id), detail);
      content.commit();
      onOpen(candidate);
    } catch {
      if (!request.signal.aborted) setError(messages.reader.continuationOpenFailed);
    } finally {
      if (!request.signal.aborted) setPending(false);
    }
  }

  return {
    onBookEnd: source && next ? ask : undefined,
    dialog: prompt && {book: prompt, pending, error, dismiss, confirm: changed ? undefined : confirm},
  };
}
