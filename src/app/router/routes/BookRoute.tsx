import {useEffect, useState} from 'react';
import {useLocation, useNavigate, useParams} from 'react-router-dom';

import {mangaCollectionId, selectSeries, type ReadingTarget, type SeriesBook} from '@shared/library/bookNavigation.js';
import {appRoutes} from '@/app/router/paths';
import {warmReaderRouteData} from '@/app/router/catalogRoutePreload';
import {ErrorPanel, LoadingPanel} from '@/app/router/RoutePanels';
import {getBackTarget, type BookRouteState} from '@/app/router/routeNavigation';
import {setRouteScrollPosition} from '@/app/router/routeScrollPositionCache';
import {getRouteErrorMessage, hasReadingProgress} from '@/app/router/routeStateHelpers';
import type {BookRouteProps} from '@/app/router/routeTypes';
import {useBookDetailRouteData} from '@/app/router/useCatalogRouteData';
import {useBookChapters} from '@/features/library/hooks/useBookChapters';
import {useMangaVolumeItems} from '@/features/library/hooks/useMangaVolumeItems';
import {useSeriesTransition} from '@/features/library/hooks/useSeriesTransition';
import type {BookChapter} from '@/features/library/models/types';
import {getBookContentLabels} from '@/features/library/models/bookContentLabels';
import {BookDetailView} from '@/features/library/pages/BookDetailView';
import {messages} from '@/i18n';

export default function BookRoute({
  bookActions,
  mangaVolumeActions,
  refreshVersion,
}: BookRouteProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const {bookId = ''} = useParams();
  const backTo = getBackTarget(location.state, appRoutes.home);
  const [completedOverride, setCompletedOverride] = useState<OptimisticBookState | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [favoriteOverride, setFavoriteOverride] = useState<OptimisticBookState | null>(null);
  const bookDetail = useBookDetailRouteData(bookId, refreshVersion);
  const serverBook = bookDetail.data?.book;
  const bookContentLabels = getBookContentLabels(bookDetail.data?.book.bookType ?? 'NovelPublished');
  const bookChapters = useBookChapters({
    bookId,
    enabled: Boolean(bookDetail.data?.book),
    loadFailedMessage: bookContentLabels.loadFailed,
    refreshVersion,
  });
  const {items: chapters, actions: volumeActions} = useMangaVolumeItems(bookId, bookChapters.chapters, mangaVolumeActions);

  const manga = serverBook?.bookType === 'Manga';
  const requestedVolume = new URLSearchParams(location.search).get('volume');
  const currentVolumeId = serverBook?.lastReadChapterId ?? bookChapters.currentVolumeId;
  const volume = manga ? chapters.find((item) => item.id === requestedVolume)
    ?? chapters.find((item) => item.id === currentVolumeId) ?? chapters[0] : undefined;
  const series = volume && chapters.length > 1
    ? selectSeries<BookChapter>(chapters, volume.id)
    : selectSeries<SeriesBook>(bookChapters.series, bookId);
  const detailRef = useSeriesTransition(series, serverBook?.id);

  useEffect(() => {
    if (
      completedOverride &&
      serverBook &&
      (completedOverride.bookId !== serverBook.id ||
        completedOverride.value === serverBook.isCompleted)
    ) {
      setCompletedOverride(null);
    }
  }, [completedOverride, serverBook]);

  useEffect(() => {
    if (
      favoriteOverride &&
      serverBook &&
      (favoriteOverride.bookId !== serverBook.id ||
        favoriteOverride.value === serverBook.isFavorite)
    ) {
      setFavoriteOverride(null);
    }
  }, [favoriteOverride, serverBook]);

  useEffect(() => {
    if (serverBook) {
      warmReaderRouteData(serverBook);
    }
  }, [serverBook]);

  if (bookDetail.error && !bookDetail.data) {
    return <ErrorPanel message={bookDetail.error} onRetry={() => void bookDetail.retry()} />;
  }
  if (bookDetail.isLoading || !bookDetail.data) {
    return <LoadingPanel />;
  }

  const sourceBook = bookDetail.data.book;
  const book = {
    ...sourceBook,
    isCompleted:
      completedOverride?.bookId === sourceBook.id
        ? completedOverride.value
        : sourceBook.isCompleted,
    isFavorite:
      favoriteOverride?.bookId === sourceBook.id
        ? favoriteOverride.value
        : sourceBook.isFavorite,
  };
  const isFavorite = book.isFavorite;
  const isMultiVolumeManga = manga && chapters.length > 1;
  const canResume = isMultiVolumeManga && volume ? volume.id === currentVolumeId : hasReadingProgress(book);
  const showDetail = (id: string, volumeId?: string) => {
    const path = volumeId ? appRoutes.bookVolume(id, volumeId) : appRoutes.book(id);
    setRouteScrollPosition(path, 0);
    void navigate(path, {state: {backTo, fromSeries: true} satisfies BookRouteState});
  };
  const read = (target?: ReadingTarget) => {
    void navigate(appRoutes.reader(book.id), {
      state: {
        backTo,
        initialChapterId: target?.chapterId ?? (!canResume ? volume?.id : undefined),
        initialIndex: target?.index,
        initialSide: target?.side,
        restoreProgress: !target && canResume,
        ...(!target && canResume && book.lastReadChapterId
          ? {resumeChapterId: book.lastReadChapterId}
          : {}),
      } satisfies BookRouteState,
    });
  };
  const handleToggleFavorite = async () => {
    setFavoriteOverride({bookId: book.id, value: !book.isFavorite});

    try {
      await bookActions.onToggleFavorite(book);
    } catch {
      setFavoriteOverride(null);
    }
  };
  const handleToggleCompleted = async () => {
    setCompletedOverride({bookId: book.id, value: !book.isCompleted});
    try {
      await bookActions.onToggleCompleted(book);
    } catch {
      setCompletedOverride(null);
    }
  };
  const handleDeleteBook = async (options: {deleteSourceFiles: boolean}) => {
    try {
      setDeleteError(null);
      await bookActions.onDeleteBook(book.id, options);
      const deletedSeries = appRoutes.shelfCollection(book.shelfId, mangaCollectionId(book.id));
      void navigate(backTo === deletedSeries ? appRoutes.shelf(book.shelfId) : backTo, {replace: true});
    } catch (error) {
      setDeleteError(getRouteErrorMessage(error, messages.book.deleteFailed));
      throw error;
    }
  };

  return (
    <BookDetailView
      detailRef={detailRef}
      book={volume?.metadata ? {...book, ...volume.metadata} : book}
      volume={volume}
      canResume={canResume}
      navigation={volume?.navigation ?? bookChapters.navigation}
      series={series}
      onSelectSeriesBook={(id) => showDetail(id)}
      onSelectVolume={(id) => showDetail(book.id, id)}
      chapterError={bookChapters.error}
      chapters={chapters}
      contentLabels={bookContentLabels}
      deleteError={deleteError}
      isChapterLoading={bookChapters.isLoading}
      isCompletedPending={bookActions.pendingCompletedBookIds.has(book.id)}
      isDeletingBook={bookActions.deletingBookId === book.id}
      isFavorite={isFavorite}
      isFavoritePending={bookActions.pendingFavoriteBookIds.has(book.id)}
      mangaVolumeActions={volumeActions}
      onBack={() => location.state?.fromSeries ? navigate(-1) : navigate(backTo, {replace: true})}
      onDeleteBook={handleDeleteBook}
      onRetryChapters={bookChapters.retry}
      onSelectChapter={read}
      onStartReading={() => read()}
      onToggleCompleted={handleToggleCompleted}
      onToggleFavorite={handleToggleFavorite}
    />
  );
}

interface OptimisticBookState {
  bookId: string;
  value: boolean;
}
