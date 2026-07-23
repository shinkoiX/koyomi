import {type KeyboardEvent, type RefObject} from 'react';
import {createPortal} from 'react-dom';

import {
  BookOpen,
  CheckSquare2,
  Circle,
  CircleCheck,
  Download,
  Heart,
  HeartOff,
  Trash2,
} from 'lucide-react';
import {AnimatePresence, motion} from 'motion/react';

import {messages} from '@/i18n';
import {themeClasses} from '@/theme/tokens';

import type {LibraryBook} from '../models/types';
import type {BookActionMenuPosition} from './useBookActionMenu';

interface BookActionMenuProps {
  book: LibraryBook;
  id: string;
  isCompletedPending: boolean;
  isFavoritePending: boolean;
  isOpen: boolean;
  menuRef: RefObject<HTMLDivElement | null>;
  onClose: (restoreFocus?: boolean) => void;
  onDelete: () => void;
  onDownload: () => void;
  onOpenBook: () => void;
  onSelect: () => void;
  onToggleCompleted: () => void;
  onToggleFavorite: () => void;
  position: BookActionMenuPosition;
}

export function BookActionMenu({
  book,
  id,
  isCompletedPending,
  isFavoritePending,
  isOpen,
  menuRef,
  onClose,
  onDelete,
  onDownload,
  onOpenBook,
  onSelect,
  onToggleCompleted,
  onToggleFavorite,
  position,
}: BookActionMenuProps) {
  const FavoriteIcon = book.isFavorite ? HeartOff : Heart;
  const CompletionIcon = book.isCompleted ? Circle : CircleCheck;

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const items = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)')];
    const activeIndex = items.indexOf(document.activeElement as HTMLButtonElement);
    let nextIndex: number | null = null;

    if (event.key === 'ArrowDown') {
      nextIndex = activeIndex < items.length - 1 ? activeIndex + 1 : 0;
    } else if (event.key === 'ArrowUp') {
      nextIndex = activeIndex > 0 ? activeIndex - 1 : items.length - 1;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = items.length - 1;
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      onClose(true);
      return;
    } else if (event.key === 'Tab') {
      onClose();
      return;
    }

    if (nextIndex !== null && items[nextIndex]) {
      event.preventDefault();
      items[nextIndex].focus();
    }
  }

  return createPortal(
    <AnimatePresence>
      {isOpen ? (
        <motion.div
          ref={menuRef}
          animate={{opacity: 1, scale: 1, y: 0}}
          aria-label={messages.book.actionsFor(book.title)}
          className={`fixed z-[100] w-52 overflow-hidden rounded-xl p-1.5 text-sm ${themeClasses.floatingPanel}`}
          exit={{opacity: 0, scale: 0.98, y: -4}}
          id={id}
          initial={{opacity: 0, scale: 0.98, y: -4}}
          onKeyDown={handleKeyDown}
          role="menu"
          style={position}
          transition={{duration: 0.12, ease: 'easeOut'}}
        >
          <BookActionMenuItem
            icon={CheckSquare2}
            label={messages.book.selectAction}
            onClick={onSelect}
          />
          <BookActionMenuItem
            icon={BookOpen}
            label={messages.book.viewDetails}
            onClick={onOpenBook}
          />
          <BookActionMenuItem
            icon={Download}
            label={messages.book.downloadAction}
            onClick={onDownload}
          />
          {book.bookType !== 'Manga' || !book.isCompleted ? (
            <BookActionMenuItem
              disabled={isCompletedPending}
              icon={CompletionIcon}
              isBusy={isCompletedPending}
              label={book.isCompleted ? messages.book.markAsNotCompleted : messages.book.markAsCompleted}
              onClick={onToggleCompleted}
            />
          ) : null}
          <BookActionMenuItem
            disabled={isFavoritePending}
            icon={FavoriteIcon}
            isBusy={isFavoritePending}
            label={book.isFavorite ? messages.book.removeFromFavorite : messages.book.addToFavorite}
            onClick={onToggleFavorite}
          />
          <BookActionMenuItem
            danger
            icon={Trash2}
            label={messages.book.deleteAction}
            onClick={onDelete}
          />
        </motion.div>
      ) : null}
    </AnimatePresence>,
    document.body,
  );
}

function BookActionMenuItem({
  danger = false,
  disabled = false,
  icon: Icon,
  isBusy = false,
  label,
  onClick,
}: {
  danger?: boolean;
  disabled?: boolean;
  icon: typeof BookOpen;
  isBusy?: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      aria-busy={isBusy}
      className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
        danger
          ? 'text-danger hover:bg-danger-soft'
          : 'text-fg-secondary hover:bg-surface hover:text-fg-primary'
      }`}
      disabled={disabled}
      onClick={onClick}
      role="menuitem"
      type="button"
    >
      <Icon className="h-4 w-4 shrink-0" />
      <span>{label}</span>
    </button>
  );
}
