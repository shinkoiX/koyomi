import {useLayoutEffect, useRef} from 'react';

import {useLocation, useNavigate, useParams} from 'react-router-dom';

import {appRoutes} from '@/app/router/paths';
import {ensureReaderHomeFallbackHistory} from '@/app/router/readerHomeFallback';
import {ErrorPanel, LoadingPanel} from '@/app/router/RoutePanels';
import {getBackTarget, hasBookRouteState} from '@/app/router/routeNavigation';
import {getCloseTarget, getInitialChapterId, getRestoreProgress} from '@/app/router/routeStateHelpers';
import type {RefreshableRouteProps} from '@/app/router/routeTypes';
import {useBookDetailRouteData} from '@/app/router/useCatalogRouteData';
import {useMangaReaderRouteViewModel} from '@/app/router/useMangaReaderRouteViewModel';
import {useReaderRouteViewModel} from '@/app/router/useReaderRouteViewModel';
import {MangaReaderOverlay} from '@/features/reader/components/MangaReaderOverlay';
import {ReaderBookStylesheet} from '@/features/reader/components/ReaderBookStylesheet';
import {ReaderOverlay} from '@/features/reader/components/ReaderOverlay';

export default function ReaderRoute({refreshVersion}: RefreshableRouteProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const hasSeededHomeFallbackRef = useRef(false);
  const {bookId = ''} = useParams();
  const hasRouteState = hasBookRouteState(location.state);
  const backTo = getBackTarget(location.state, appRoutes.home);
  const closeTo = getCloseTarget(location.state) ?? (hasRouteState ? null : appRoutes.home);
  const initialChapterId = getInitialChapterId(location.state);
  const shouldRestoreProgress = !initialChapterId && (getRestoreProgress(location.state) || !hasRouteState);
  const bookDetail = useBookDetailRouteData(bookId, refreshVersion);
  const book = bookDetail.data?.book ?? null;
  const mangaBook = book?.bookType === 'Manga' ? book : null;
  const textBook = book && book.bookType !== 'Manga' ? book : null;

  useLayoutEffect(() => {
    if (!hasRouteState && !hasSeededHomeFallbackRef.current) {
      hasSeededHomeFallbackRef.current = true;
      ensureReaderHomeFallbackHistory(location);
    }
  }, [hasRouteState, location]);

  const readerRouteViewModel = useReaderRouteViewModel({
    backTo,
    book: textBook,
    bookId,
    closeTo,
    initialChapterId,
    initialIndex: location.state?.initialIndex,
    navigate,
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
    restoreProgress: shouldRestoreProgress,
  });

  if (bookDetail.error && !bookDetail.data) {
    return <ErrorPanel message={bookDetail.error} onRetry={() => void bookDetail.retry()} />;
  }
  if (bookDetail.isLoading || !bookDetail.data) {
    return <LoadingPanel />;
  }

  if (bookDetail.data.book.bookType === 'Manga') {
    return <MangaReaderOverlay {...mangaReaderRouteViewModel.mangaReaderOverlayProps} />;
  }

  return (
    <>
      <ReaderBookStylesheet css={readerRouteViewModel.bookStylesheet} />
      <ReaderOverlay {...readerRouteViewModel.readerOverlayProps} />
    </>
  );
}
