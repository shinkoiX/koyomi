import {useEffect, useLayoutEffect, useRef, useState} from 'react';

import {useLocation, useNavigate, useNavigationType, useParams} from 'react-router-dom';

import {resumeChapter} from '@/features/reader/models/seriesContinuation';
import {SeriesContinuationDialog} from '@/features/reader/components/SeriesContinuationDialog';
import {useSeriesContinuation} from '@/app/router/useSeriesContinuation';
import {appRoutes} from '@/app/router/paths';
import {loadReaderBootstrap} from '@/app/router/readerBootstrapPreload';
import {ensureReaderHomeFallbackHistory} from '@/app/router/readerHomeFallback';
import {ErrorPanel, LoadingPanel} from '@/app/router/RoutePanels';
import {getBackTarget, hasBookRouteState, type BookRouteState} from '@/app/router/routeNavigation';
import {getCloseTarget, getInitialChapterId, getRestoreProgress} from '@/app/router/routeStateHelpers';
import type {RefreshableRouteProps} from '@/app/router/routeTypes';
import {useBookDetailRouteData} from '@/app/router/useCatalogRouteData';
import {useMangaReaderRouteViewModel} from '@/app/router/useMangaReaderRouteViewModel';
import {useReaderRouteViewModel} from '@/app/router/useReaderRouteViewModel';
import {MangaReaderOverlay} from '@/features/reader/components/MangaReaderOverlay';
import {ReaderBookStylesheet} from '@/features/reader/components/ReaderBookStylesheet';
import {ReaderOverlay} from '@/features/reader/components/ReaderOverlay';

export default function ReaderRoute({refreshVersion}: RefreshableRouteProps) {
  const {bookId} = useParams();
  const [finished, setFinished] = useState<string[]>([]);
  const location = useLocation();
  return <ReaderSession
    key={bookId}
    refreshVersion={refreshVersion}
    returning={finished.includes(location.key)}
    markFinished={() => setFinished((keys) => [...keys, location.key])}
  />;
}

function ReaderSession({refreshVersion, returning, markFinished}: RefreshableRouteProps & {
  key?: string;
  returning: boolean;
  markFinished: () => void;
}) {
  const location = useLocation();
  const pushed = useNavigationType() === 'PUSH';
  const navigate = useNavigate();
  const hasSeededHomeFallbackRef = useRef(false);
  const {bookId = ''} = useParams();
  const hasRouteState = hasBookRouteState(location.state);
  const needsDirectBootstrap = !hasRouteState && Boolean(bookId);
  const [resolvedDirectBootstrapBookId, setResolvedDirectBootstrapBookId] = useState<string | null>(
    () => (needsDirectBootstrap ? null : bookId),
  );
  const isWaitingForDirectBootstrap = needsDirectBootstrap && resolvedDirectBootstrapBookId !== bookId;
  const backTo = getBackTarget(location.state, appRoutes.home);
  const closeTo = getCloseTarget(location.state) ?? (hasRouteState ? null : appRoutes.home);
  const initialChapterId = returning ? undefined : getInitialChapterId(location.state);
  const shouldRestoreProgress = !initialChapterId && (returning || getRestoreProgress(location.state) || !hasRouteState);

  useEffect(() => {
    if (!needsDirectBootstrap || resolvedDirectBootstrapBookId === bookId) {
      return;
    }

    let isCancelled = false;

    async function resolveDirectReaderOpen() {
      try {
        await loadReaderBootstrap(bookId, {resolveSeries: false});
      } catch {
        // Fall through to standard loading when bootstrap fails.
      }

      if (!isCancelled) {
        setResolvedDirectBootstrapBookId(bookId);
      }
    }

    void resolveDirectReaderOpen();

    return () => {
      isCancelled = true;
    };
  }, [bookId, needsDirectBootstrap, resolvedDirectBootstrapBookId]);

  const bookDetail = useBookDetailRouteData(bookId, refreshVersion, !isWaitingForDirectBootstrap);
  const book = isWaitingForDirectBootstrap ? null : (bookDetail.data?.book ?? null);
  const mangaBook = book?.bookType === 'Manga' ? book : null;
  const textBook = book && book.bookType !== 'Manga' ? book : null;

  useLayoutEffect(() => {
    if (!hasRouteState && !hasSeededHomeFallbackRef.current) {
      hasSeededHomeFallbackRef.current = true;
      ensureReaderHomeFallbackHistory(location);
    }
  }, [hasRouteState, location]);

  const flushActiveReaderProgressRef = useRef<() => void>(() => undefined);
  const handleSelectSeriesBook = (targetBookId: string) => {
    if (!targetBookId || targetBookId === bookId) {
      return;
    }

    flushActiveReaderProgressRef.current();
    markFinished();
    void navigate(appRoutes.reader(targetBookId), {state: {
      backTo,
      closeTo: closeTo ?? undefined,
      restoreProgress: true,
    } satisfies BookRouteState});
  };

  const readerRouteViewModel = useReaderRouteViewModel({
    backTo,
    book: textBook,
    bookId,
    closeTo,
    initialChapterId,
    resumeChapterId: pushed && shouldRestoreProgress ? location.state?.resumeChapterId : undefined,
    initialIndex: location.state?.initialIndex,
    navigate,
    onSelectSeriesBook: handleSelectSeriesBook,
    restoreProgress: shouldRestoreProgress,
  });
  const mangaReaderRouteViewModel = useMangaReaderRouteViewModel({
    backTo,
    book: mangaBook,
    bookId,
    closeTo,
    initialVolumeId: initialChapterId,
    initialIndex: location.state?.initialIndex,
    initialSide: location.state?.initialSide,
    navigate,
    onSelectSeriesBook: handleSelectSeriesBook,
    restoreProgress: shouldRestoreProgress,
  });
  flushActiveReaderProgressRef.current = mangaBook
    ? mangaReaderRouteViewModel.flushProgress
    : readerRouteViewModel.flushProgress;

  const continuation = useSeriesContinuation(
    book,
    mangaBook ? mangaReaderRouteViewModel.continuation : readerRouteViewModel.continuation,
    (target) => {
      markFinished();
      void navigate(appRoutes.reader(target.id), {state: {
        backTo,
        closeTo: closeTo ?? undefined,
        restoreProgress: !!target.progress,
        resumeChapterId: resumeChapter(target) ?? undefined,
      } satisfies BookRouteState});
    },
    refreshVersion,
  );

  if (isWaitingForDirectBootstrap) {
    return <LoadingPanel />;
  }
  if (bookDetail.error && !bookDetail.data) {
    return <ErrorPanel message={bookDetail.error} onRetry={() => void bookDetail.retry()} />;
  }
  if (bookDetail.isLoading || !bookDetail.data) {
    return <LoadingPanel />;
  }

  return (
    <>
      {mangaBook ? (
        <MangaReaderOverlay
          {...mangaReaderRouteViewModel.mangaReaderOverlayProps}
          onBookEnd={continuation.onBookEnd}
          onBookStart={continuation.onBookStart}
        />
      ) : (
        <>
          <ReaderBookStylesheet css={readerRouteViewModel.bookStylesheet} />
          <ReaderOverlay
            {...readerRouteViewModel.readerOverlayProps}
            onBookEnd={continuation.onBookEnd}
            onBookStart={continuation.onBookStart}
          />
        </>
      )}
      {continuation.dialog && <SeriesContinuationDialog {...continuation.dialog} />}
    </>
  );
}
