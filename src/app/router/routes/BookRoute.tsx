import {useEffect, useMemo, useState} from 'react';
import {useLocation, useNavigate, useParams} from 'react-router-dom';

import {appRoutes} from '@/app/router/paths';
import {warmReaderRouteData} from '@/app/router/catalogRoutePreload';
import {ErrorPanel, LoadingPanel} from '@/app/router/RoutePanels';
import {getBackTarget, type BookRouteState} from '@/app/router/routeNavigation';
import {getRouteErrorMessage, hasReadingProgress} from '@/app/router/routeStateHelpers';
import type {BookRouteProps} from '@/app/router/routeTypes';
import {useBookDetailRouteData} from '@/app/router/useCatalogRouteData';
import {useBookChapters} from '@/features/library/hooks/useBookChapters';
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
  const [mangaVolumeOverride, setMangaVolumeOverride] = useState<OptimisticMangaVolumeState | null>(null);
  const bookDetail = useBookDetailRouteData(bookId, refreshVersion);
  const serverBook = bookDetail.data?.book;
  const bookContentLabels = getBookContentLabels(bookDetail.data?.book.bookType ?? 'NovelPublished');
  const bookChapters = useBookChapters({
    bookId,
    enabled: Boolean(bookDetail.data?.book),
    loadFailedMessage: bookContentLabels.loadFailed,
    refreshVersion,
  });
  const serverCompletedVolumeIds = useMemo(
    () => new Set<string>(
      bookChapters.chapters.filter((chapter) => chapter.isCompleted).map((chapter) => chapter.id),
    ),
    [bookChapters.chapters],
  );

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
    if (
      mangaVolumeOverride &&
      (
        mangaVolumeOverride.bookId !== bookId ||
        haveSameValues(mangaVolumeOverride.completedVolumeIds, serverCompletedVolumeIds)
      )
    ) {
      setMangaVolumeOverride(null);
    }
  }, [bookId, mangaVolumeOverride, serverCompletedVolumeIds]);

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
  const completedVolumeIds = mangaVolumeOverride?.bookId === book.id
    ? mangaVolumeOverride.completedVolumeIds
    : serverCompletedVolumeIds;
  const chapters = bookChapters.chapters.map((chapter) => ({
    ...chapter,
    isCompleted: completedVolumeIds.has(chapter.id),
  }));
  const handleToggleFavorite = async () => {
    setFavoriteOverride({bookId: book.id, value: !book.isFavorite});

    try {
      await bookActions.onToggleFavorite(book);
    } catch {
      setFavoriteOverride(null);
    }
  };
  const handleToggleCompleted = async () => {
    if (book.bookType === 'Manga' && book.isCompleted) {
      return;
    }

    const nextCompleted = !book.isCompleted;
    setCompletedOverride({bookId: book.id, value: nextCompleted});

    if (book.bookType === 'Manga') {
      setMangaVolumeOverride({
        bookId: book.id,
        completedVolumeIds: new Set<string>(chapters.map((chapter) => chapter.id)),
      });
    }

    try {
      await bookActions.onToggleCompleted(book);
    } catch {
      setCompletedOverride(null);
      setMangaVolumeOverride(null);
    }
  };
  const handleToggleMangaVolume = async (volumeId: string) => {
    const nextCompletedVolumeIds = new Set<string>(completedVolumeIds);
    const isCompleted = nextCompletedVolumeIds.has(volumeId);

    if (isCompleted) {
      nextCompletedVolumeIds.delete(volumeId);
    } else {
      nextCompletedVolumeIds.add(volumeId);
    }
    applyOptimisticMangaCompletion(nextCompletedVolumeIds);

    try {
      if (isCompleted) {
        await mangaVolumeActions.onClearCompleted(book.id, volumeId, 'volume');
      } else {
        await mangaVolumeActions.onMarkCompleted(book.id, volumeId, 'volume');
      }
    } catch {
      clearOptimisticMangaCompletion();
    }
  };
  const handleMarkMangaVolumesThrough = async (volumeId: string) => {
    const selectedVolumeIndex = chapters.findIndex((chapter) => chapter.id === volumeId);

    if (selectedVolumeIndex < 0) {
      return;
    }

    const nextCompletedVolumeIds = new Set<string>(completedVolumeIds);

    for (const chapter of chapters.slice(0, selectedVolumeIndex + 1)) {
      nextCompletedVolumeIds.add(chapter.id);
    }
    applyOptimisticMangaCompletion(nextCompletedVolumeIds);

    try {
      await mangaVolumeActions.onMarkCompleted(book.id, volumeId, 'through');
    } catch {
      clearOptimisticMangaCompletion();
    }
  };
  const handleClearMangaVolumesThrough = async (volumeId: string) => {
    const selectedVolumeIndex = chapters.findIndex((chapter) => chapter.id === volumeId);

    if (selectedVolumeIndex < 0) {
      return;
    }

    const nextCompletedVolumeIds = new Set<string>(completedVolumeIds);

    for (const chapter of chapters.slice(0, selectedVolumeIndex + 1)) {
      nextCompletedVolumeIds.delete(chapter.id);
    }
    applyOptimisticMangaCompletion(nextCompletedVolumeIds);

    try {
      await mangaVolumeActions.onClearCompleted(book.id, volumeId, 'through');
    } catch {
      clearOptimisticMangaCompletion();
    }
  };

  function applyOptimisticMangaCompletion(nextCompletedVolumeIds: ReadonlySet<string>) {
    setMangaVolumeOverride({bookId: book.id, completedVolumeIds: nextCompletedVolumeIds});
    setCompletedOverride({
      bookId: book.id,
      value: chapters.length > 0 && chapters.every((chapter) => nextCompletedVolumeIds.has(chapter.id)),
    });
  }

  function clearOptimisticMangaCompletion() {
    setMangaVolumeOverride(null);
    setCompletedOverride(null);
  }
  const handleDeleteBook = async (options: {deleteSourceFiles: boolean}) => {
    try {
      setDeleteError(null);
      await bookActions.onDeleteBook(book.id, options);
      void navigate(backTo, {replace: true});
    } catch (error) {
      setDeleteError(getRouteErrorMessage(error, messages.book.deleteFailed));
      throw error;
    }
  };

  return (
    <BookDetailView
      book={book}
      chapterError={bookChapters.error}
      chapters={chapters}
      contentLabels={bookContentLabels}
      deleteError={deleteError}
      isChapterLoading={bookChapters.isLoading}
      isCompletedPending={bookActions.pendingCompletedBookIds.has(book.id)}
      isDeletingBook={bookActions.deletingBookId === book.id}
      isFavorite={isFavorite}
      isFavoritePending={bookActions.pendingFavoriteBookIds.has(book.id)}
      mangaVolumeActions={{
        isPending: mangaVolumeActions.pendingBookIds.has(book.id),
        onClearThrough: (volumeId) => void handleClearMangaVolumesThrough(volumeId),
        onDownload: (volumeId) => mangaVolumeActions.onDownload(book.id, volumeId),
        onMarkThrough: (volumeId) => void handleMarkMangaVolumesThrough(volumeId),
        onToggle: (volumeId) => void handleToggleMangaVolume(volumeId),
      }}
      onBack={() => navigate(backTo, {replace: true})}
      onDeleteBook={handleDeleteBook}
      onRetryChapters={bookChapters.retry}
      onSelectChapter={(chapterId) =>
        navigate(appRoutes.reader(book.id), {
          state: {
            backTo,
            initialChapterId: chapterId,
          } satisfies BookRouteState,
        })}
      onStartReading={() =>
        navigate(appRoutes.reader(book.id), {
          state: {
            backTo,
            restoreProgress: hasReadingProgress(book),
          } satisfies BookRouteState,
        })}
      onToggleCompleted={handleToggleCompleted}
      onToggleFavorite={handleToggleFavorite}
    />
  );
}

interface OptimisticBookState {
  bookId: string;
  value: boolean;
}

interface OptimisticMangaVolumeState {
  bookId: string;
  completedVolumeIds: ReadonlySet<string>;
}

function haveSameValues(left: ReadonlySet<string>, right: ReadonlySet<string>) {
  return left.size === right.size && [...left].every((value) => right.has(value));
}
