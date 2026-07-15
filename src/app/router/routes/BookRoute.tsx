import {useEffect, useState} from 'react';
import {useLocation, useNavigate, useParams} from 'react-router-dom';

import {appRoutes} from '@/app/router/paths';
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
  });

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
      navigate(backTo, {replace: true});
    } catch (error) {
      setDeleteError(getRouteErrorMessage(error, messages.book.deleteFailed));
      throw error;
    }
  };

  return (
    <BookDetailView
      book={book}
      chapterError={bookChapters.error}
      chapters={bookChapters.chapters}
      contentLabels={bookContentLabels}
      deleteError={deleteError}
      isChapterLoading={bookChapters.isLoading}
      isCompletedPending={bookActions.pendingCompletedBookIds.has(book.id)}
      isDeletingBook={bookActions.deletingBookId === book.id}
      isFavorite={isFavorite}
      isFavoritePending={bookActions.pendingFavoriteBookIds.has(book.id)}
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
