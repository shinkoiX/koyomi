import {useEffect, useRef, useState, type ReactNode} from 'react';

import {Ellipsis} from 'lucide-react';

import {CoverImage} from '@/components/shared/CoverImage';
import {BookActionMenu} from '@/features/library/components/BookActionMenu';
import {BookCompletionBadge} from '@/features/library/components/BookCompletionBadge';
import {BookDeleteDialog} from '@/features/library/components/BookDeleteDialog';
import {selectBookListCover} from '@/features/library/models/coverPresentation';
import {messages} from '@/i18n';
import {themeClasses} from '@/theme/tokens';

import type {BookCardActions, LibraryBook} from '../models/types';
import {useBookActionMenu} from './useBookActionMenu';

interface LibraryBookCardProps {
  actions: BookCardActions;
  allowHorizontalTouchScroll?: boolean;
  book: LibraryBook;
  coverOverlay?: ReactNode;
  index?: number;
  onOpenCover?: (book: LibraryBook) => void;
  onOpenBook: (book: LibraryBook) => void;
  onPrefetchBook?: (book: LibraryBook) => void;
  showTitle?: boolean;
}

export function LibraryBookCard({
  actions,
  allowHorizontalTouchScroll = false,
  book,
  coverOverlay,
  index = 0,
  onOpenCover,
  onOpenBook,
  onPrefetchBook,
  showTitle = true,
}: LibraryBookCardProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const [completedOverride, setCompletedOverride] = useState<OptimisticBookState | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [favoriteOverride, setFavoriteOverride] = useState<OptimisticBookState | null>(null);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const actionMenu = useBookActionMenu({cardRef, triggerRef});
  const displayBook = {
    ...book,
    isCompleted:
      completedOverride?.bookId === book.id ? completedOverride.value : book.isCompleted,
    isFavorite:
      favoriteOverride?.bookId === book.id ? favoriteOverride.value : book.isFavorite,
  };

  useEffect(() => {
    if (
      completedOverride?.bookId === book.id &&
      book.isCompleted === completedOverride.value
    ) {
      setCompletedOverride(null);
    }
  }, [book.id, book.isCompleted, completedOverride]);

  useEffect(() => {
    if (
      favoriteOverride?.bookId === book.id &&
      book.isFavorite === favoriteOverride.value
    ) {
      setFavoriteOverride(null);
    }
  }, [book.id, book.isFavorite, favoriteOverride]);

  function handleOpenBook() {
    actionMenu.closeMenu();
    onOpenBook(displayBook);
  }

  function handleOpenCover() {
    actionMenu.closeMenu();
    (onOpenCover ?? onOpenBook)(displayBook);
  }

  async function handleToggleFavorite() {
    actionMenu.closeMenu();
    setFavoriteOverride({bookId: book.id, value: !displayBook.isFavorite});

    try {
      await actions.onToggleFavorite(displayBook);
    } catch {
      setFavoriteOverride(null);
    }
  }

  async function handleToggleCompleted() {
    actionMenu.closeMenu();
    setCompletedOverride({bookId: book.id, value: !displayBook.isCompleted});

    try {
      await actions.onToggleCompleted(displayBook);
    } catch {
      setCompletedOverride(null);
    }
  }

  function handleOpenDeleteDialog() {
    actionMenu.closeMenu();
    setDeleteError(null);
    setIsDeleteDialogOpen(true);
  }

  function handleDownloadBook() {
    actionMenu.closeMenu();
    actions.onDownloadBook(book.id);
  }

  async function handleDeleteBook(options: {deleteSourceFiles: boolean}) {
    try {
      setDeleteError(null);
      await actions.onDeleteBook(book.id, options);
    } catch (error) {
      setDeleteError(getErrorMessage(error));
      throw error;
    }
  }

  return (
    <div
      {...actionMenu.cardInteractionProps}
      ref={cardRef}
      className={`book-card group flex select-none flex-col gap-[var(--koyomi-spacing-card-content-gap)] ${
        allowHorizontalTouchScroll ? '[touch-action:pan-x_pan-y]' : 'touch-pan-y'
      }`}
      data-index={index}
      data-menu-open={actionMenu.isOpen}
      onDragStart={(event) => event.preventDefault()}
      onFocusCapture={() => onPrefetchBook?.(displayBook)}
      onPointerEnter={() => onPrefetchBook?.(displayBook)}
      onTouchStart={() => onPrefetchBook?.(displayBook)}
    >
      <div
        className={`relative aspect-[var(--koyomi-ratio-book-cover)] overflow-hidden rounded-[var(--koyomi-radius-cover)] ${themeClasses.panel}`}
      >
        <button
          className="absolute inset-0 cursor-pointer"
          onClick={handleOpenCover}
          type="button"
        >
          <div className="cover-hover-content relative h-full w-full">
            <CoverImage
              cover={selectBookListCover(book)}
              fetchPriority={index < 10 ? 'high' : 'auto'}
              imageClassName="h-full w-full object-cover"
              loading={index < 10 ? 'eager' : 'lazy'}
              title={book.title}
            />
            {displayBook.isCompleted ? (
              <BookCompletionBadge className="pointer-events-none absolute left-3 top-3 z-10" />
            ) : null}
          </div>
        </button>

        <div className="book-card-hover-overlay pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-black/0 to-transparent" />
        {coverOverlay}

        <button
          ref={triggerRef}
          aria-controls={actionMenu.menuId}
          aria-expanded={actionMenu.isOpen}
          aria-haspopup="menu"
          aria-label={messages.book.actionsFor(book.title)}
          className={`book-card-action-trigger absolute bottom-3 right-3 flex h-[var(--koyomi-size-book-action)] w-[var(--koyomi-size-book-action)] items-center justify-center rounded-full shadow-lg ${themeClasses.floatingMenuTrigger}`}
          onClick={actionMenu.handleTriggerClick}
          onPointerDown={(event) => event.stopPropagation()}
          type="button"
        >
          <Ellipsis className="h-[var(--koyomi-size-icon-small)] w-[var(--koyomi-size-icon-small)]" />
        </button>
      </div>

      {showTitle ? (
        <div className="px-1">
          <button
            className="book-card-title line-clamp-1 cursor-pointer text-left text-sm font-semibold leading-snug text-fg-primary transition-colors"
            onClick={handleOpenBook}
            title={book.title}
            type="button"
          >
            {book.title}
          </button>
        </div>
      ) : null}

      <BookActionMenu
        book={displayBook}
        id={actionMenu.menuId}
        isCompletedPending={actions.pendingCompletedBookIds.has(book.id)}
        isFavoritePending={actions.pendingFavoriteBookIds.has(book.id)}
        isOpen={actionMenu.isOpen}
        menuRef={actionMenu.menuRef}
        onClose={actionMenu.closeMenu}
        onDelete={handleOpenDeleteDialog}
        onDownload={handleDownloadBook}
        onOpenBook={handleOpenBook}
        onToggleCompleted={handleToggleCompleted}
        onToggleFavorite={handleToggleFavorite}
        position={actionMenu.position}
      />
      <BookDeleteDialog
        error={deleteError}
        isDeleting={actions.deletingBookId === book.id}
        isOpen={isDeleteDialogOpen}
        onClose={() => setIsDeleteDialogOpen(false)}
        onDelete={handleDeleteBook}
      />
    </div>
  );
}

interface OptimisticBookState {
  bookId: string;
  value: boolean;
}

function getErrorMessage(error: unknown) {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  return messages.book.deleteFailed;
}
