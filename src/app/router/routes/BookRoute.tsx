import {useState} from 'react';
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
  deletingBookId,
  onAddFavoriteBook,
  onDeleteBook,
  onRemoveFavoriteBook,
  pendingFavoriteBookIds,
  refreshVersion,
}: BookRouteProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const {bookId = ''} = useParams();
  const backTo = getBackTarget(location.state, appRoutes.home);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const bookDetail = useBookDetailRouteData(bookId, refreshVersion);
  const bookContentLabels = getBookContentLabels(bookDetail.data?.book.bookType ?? 'NovelPublished');
  const bookChapters = useBookChapters({
    bookId,
    enabled: Boolean(bookDetail.data?.book),
    loadFailedMessage: bookContentLabels.loadFailed,
  });

  if (bookDetail.error && !bookDetail.data) {
    return <ErrorPanel message={bookDetail.error} onRetry={() => void bookDetail.retry()} />;
  }
  if (bookDetail.isLoading || !bookDetail.data) {
    return <LoadingPanel />;
  }

  const book = bookDetail.data.book;
  const isFavorite = bookDetail.data.isFavorite;
  const handleToggleFavorite = () => {
    void (isFavorite ? onRemoveFavoriteBook(book.id) : onAddFavoriteBook(book.id));
  };
  const handleDeleteBook = async (options: {deleteSourceFiles: boolean}) => {
    try {
      setDeleteError(null);
      await onDeleteBook(book.id, options);
      navigate(backTo, {replace: true});
    } catch (error) {
      setDeleteError(getRouteErrorMessage(error, messages.book.deleteFailed));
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
      isDeletingBook={deletingBookId === book.id}
      isFavorite={isFavorite}
      isFavoritePending={pendingFavoriteBookIds.has(book.id)}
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
      onToggleFavorite={handleToggleFavorite}
    />
  );
}
