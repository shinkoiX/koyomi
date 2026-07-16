import {useState, type Dispatch, type SetStateAction} from 'react';

import {
  findCachedBook,
  updateCachedBookCompletion,
  updateCachedBookFavorite,
} from '@/app/router/catalogRouteCacheBookUpdates';
import {invalidateShelfCollectionRouteData} from '@/app/router/catalogRouteCacheInvalidation';
import type {MangaVolumeCompletionScope} from '@/features/library/models/types';
import {messages} from '@/i18n';
import {libraryGateway} from '@/services/library/libraryGateway';

export function useBookCatalogMutations({
  invalidateShelfCatalogData,
  notifyCatalogDataChanged,
  refreshCatalogData,
  setError,
}: {
  invalidateShelfCatalogData: (
    shelfIds: string | readonly string[],
    options?: {contentChanged?: boolean},
  ) => void;
  notifyCatalogDataChanged: () => void;
  refreshCatalogData: (options?: {contentChanged?: boolean}) => void;
  setError: Dispatch<SetStateAction<string | null>>;
}) {
  const [deletingBookId, setDeletingBookId] = useState<string | null>(null);
  const [pendingCompletedBookIds, setPendingCompletedBookIds] =
    useState<ReadonlySet<string>>(() => new Set());
  const [pendingFavoriteBookIds, setPendingFavoriteBookIds] =
    useState<ReadonlySet<string>>(() => new Set());
  const [pendingMangaVolumeBookIds, setPendingMangaVolumeBookIds] =
    useState<ReadonlySet<string>>(() => new Set());

  async function updateFavorite(bookId: string, favorite: boolean) {
    updatePendingSet(setPendingFavoriteBookIds, bookId, true);
    const cacheUpdate = updateCachedBookFavorite(bookId, favorite);
    notifyCatalogDataChanged();

    try {
      await (favorite
        ? libraryGateway.addFavoriteBook(bookId)
        : libraryGateway.removeFavoriteBook(bookId));
      completeOptimisticBookUpdate(cacheUpdate.book !== null, cacheUpdate.shelfId);
      setError(null);
    } catch (error) {
      if (cacheUpdate.rollback()) {
        notifyCatalogDataChanged();
      } else {
        refreshBookShelf(cacheUpdate.shelfId);
      }
      setError(getErrorMessage(error, messages.library.favoriteUpdateFailed));
      throw error;
    } finally {
      updatePendingSet(setPendingFavoriteBookIds, bookId, false);
    }
  }

  async function updateBookCompletion(bookId: string, completed: boolean) {
    updatePendingSet(setPendingCompletedBookIds, bookId, true);
    const cacheUpdate = updateCachedBookCompletion(bookId, completed);
    notifyCatalogDataChanged();

    try {
      await (completed
        ? libraryGateway.markBookCompleted(bookId)
        : libraryGateway.clearBookCompleted(bookId));
      completeOptimisticBookUpdate(cacheUpdate.book !== null, cacheUpdate.shelfId);
      setError(null);
    } catch (error) {
      if (cacheUpdate.rollback()) {
        notifyCatalogDataChanged();
      } else {
        refreshBookShelf(cacheUpdate.shelfId);
      }
      setError(getErrorMessage(error, messages.library.completionUpdateFailed));
      throw error;
    } finally {
      updatePendingSet(setPendingCompletedBookIds, bookId, false);
    }
  }

  async function updateMangaCompletion(
    bookId: string,
    volumeId: string,
    scope: MangaVolumeCompletionScope,
    completed: boolean,
  ) {
    updatePendingSet(setPendingMangaVolumeBookIds, bookId, true);
    const shelfId = findCachedBook(bookId)?.shelfId ?? null;

    try {
      await (completed
        ? libraryGateway.markMangaVolumesCompleted(bookId, volumeId, scope)
        : libraryGateway.clearMangaVolumesCompleted(bookId, volumeId, scope));
      refreshBookShelf(shelfId);
      setError(null);
    } catch (error) {
      setError(getErrorMessage(error, messages.library.completionUpdateFailed));
      throw error;
    } finally {
      updatePendingSet(setPendingMangaVolumeBookIds, bookId, false);
    }
  }

  async function deleteBook(bookId: string, options: {deleteSourceFiles: boolean}) {
    setDeletingBookId(bookId);
    const shelfId = findCachedBook(bookId)?.shelfId ?? null;

    try {
      await libraryGateway.deleteBook(bookId, options);
      refreshBookShelf(shelfId, {contentChanged: true});
      setError(null);
    } catch (error) {
      setError(getErrorMessage(error, messages.common.requestFailed));
      throw error;
    } finally {
      setDeletingBookId(null);
    }
  }

  function refreshBookShelf(
    shelfId: string | null,
    options: {contentChanged?: boolean} = {},
  ) {
    if (shelfId) {
      invalidateShelfCatalogData(shelfId, options);
      return;
    }

    refreshCatalogData(options);
  }

  function refreshShelfCollectionDetails(shelfId: string | null) {
    if (!shelfId) {
      return;
    }

    invalidateShelfCollectionRouteData(shelfId);
    notifyCatalogDataChanged();
  }

  function completeOptimisticBookUpdate(
    hasCachedBook: boolean,
    shelfId: string | null,
  ) {
    if (!hasCachedBook) {
      refreshCatalogData();
      return;
    }

    refreshShelfCollectionDetails(shelfId);
  }

  return {
    addFavoriteBook: (bookId: string) => updateFavorite(bookId, true),
    clearBookCompleted: (bookId: string) => updateBookCompletion(bookId, false),
    clearMangaVolumesCompleted: (
      bookId: string,
      volumeId: string,
      scope: MangaVolumeCompletionScope,
    ) => updateMangaCompletion(bookId, volumeId, scope, false),
    deleteBook,
    deletingBookId,
    markBookCompleted: (bookId: string) => updateBookCompletion(bookId, true),
    markMangaVolumesCompleted: (
      bookId: string,
      volumeId: string,
      scope: MangaVolumeCompletionScope,
    ) => updateMangaCompletion(bookId, volumeId, scope, true),
    pendingCompletedBookIds,
    pendingFavoriteBookIds,
    pendingMangaVolumeBookIds,
    removeFavoriteBook: (bookId: string) => updateFavorite(bookId, false),
  };
}

function updatePendingSet(
  setPendingIds: Dispatch<SetStateAction<ReadonlySet<string>>>,
  id: string,
  pending: boolean,
) {
  setPendingIds((current) => {
    const next = new Set(current);
    pending ? next.add(id) : next.delete(id);
    return next;
  });
}

function getErrorMessage(error: unknown, fallbackMessage: string) {
  return error instanceof Error && error.message ? error.message : fallbackMessage;
}
