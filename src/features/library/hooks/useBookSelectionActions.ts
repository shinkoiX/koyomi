import {useState} from 'react';

import type {BookCardActions, LibraryBook} from '@/features/library/models/types';
import {useBookSelection} from '@/features/library/selection/BookSelectionContext';
import {messages} from '@/i18n';

type BookSelectionBatchAction = 'completion' | 'delete' | 'favorite';

export function useBookSelectionActions(actions: BookCardActions) {
  const selection = useBookSelection();
  const [activeAction, setActiveAction] = useState<BookSelectionBatchAction | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const books = selection.selectedBooks;
  const allFavorite = books.every((book) => book.isFavorite);
  const allCompleted = books.every((book) => book.isCompleted);

  async function runBatchAction(
    action: Exclude<BookSelectionBatchAction, 'delete'>,
    targetBooks: LibraryBook[],
    run: (book: LibraryBook) => Promise<void>,
  ): Promise<boolean> {
    setActiveAction(action);

    try {
      for (const book of targetBooks) {
        await run(book);
      }
      return true;
    } catch {
      return false;
    } finally {
      setActiveAction(null);
    }
  }

  async function toggleFavorite() {
    const targetFavorite = !allFavorite;
    const targetBooks = books.filter((book) => book.isFavorite === allFavorite);
    const didUpdate = await runBatchAction('favorite', targetBooks, actions.onToggleFavorite);

    if (didUpdate) {
      selection.updateBooks((book) => ({...book, isFavorite: targetFavorite}));
    }
  }

  async function toggleCompleted() {
    const targetCompleted = !allCompleted;
    const targetBooks = books.filter((book) => book.isCompleted !== targetCompleted);
    const didUpdate = await runBatchAction('completion', targetBooks, actions.onToggleCompleted);

    if (didUpdate) {
      selection.updateBooks((book) => ({...book, isCompleted: targetCompleted}));
    }
  }

  function openDeleteDialog() {
    setDeleteError(null);
    setIsDeleteDialogOpen(true);
  }

  async function deleteSelection(options: {deleteSourceFiles: boolean}) {
    setActiveAction('delete');

    try {
      for (const book of books) {
        await actions.onDeleteBook(book.id, options);
      }
      selection.clearSelection();
    } catch (error) {
      setDeleteError(error instanceof Error && error.message ? error.message : messages.book.deleteFailed);
      throw error;
    } finally {
      setActiveAction(null);
    }
  }

  return {
    activeAction,
    allCompleted,
    allFavorite,
    books,
    clearSelection: selection.clearSelection,
    closeDeleteDialog: () => setIsDeleteDialogOpen(false),
    deleteError,
    deleteSelection,
    isActive: selection.isActive,
    isCurrentPageSelected: selection.isCurrentPageSelected,
    isDeleteDialogOpen,
    openDeleteDialog,
    toggleCompleted,
    toggleCurrentPage: selection.toggleCurrentPage,
    toggleFavorite,
  };
}
