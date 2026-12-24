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

import {messages} from '@/i18n';

import type {LibraryBook} from '../models/types';
import {LibraryActionMenu, LibraryMenuItem, type ActionMenuProps} from './LibraryActionMenu';

interface BookActionMenuProps extends ActionMenuProps {
  book: LibraryBook;
  isCompletedPending: boolean;
  isFavoritePending: boolean;
  onDelete: () => void;
  onDownload: () => void;
  onOpenBook: () => void;
  onSelect: () => void;
  onToggleCompleted: () => void;
  onToggleFavorite: () => void;
}

export function BookActionMenu({
  book,
  isCompletedPending,
  isFavoritePending,
  onDelete,
  onDownload,
  onOpenBook,
  onSelect,
  onToggleCompleted,
  onToggleFavorite,
  ...menu
}: BookActionMenuProps) {
  const FavoriteIcon = book.isFavorite ? HeartOff : Heart;
  const CompletionIcon = book.isCompleted ? Circle : CircleCheck;

  return (
    <LibraryActionMenu {...menu} label={messages.book.actionsFor(book.title)}>
      <LibraryMenuItem
        icon={CheckSquare2}
        label={messages.book.selectAction}
        onClick={onSelect}
      />
      <LibraryMenuItem
        icon={BookOpen}
        label={messages.book.viewDetails}
        onClick={onOpenBook}
      />
      <LibraryMenuItem
        icon={Download}
        label={messages.book.downloadAction}
        onClick={onDownload}
      />
      {book.bookType !== 'Manga' || !book.isCompleted ? (
        <LibraryMenuItem
          disabled={isCompletedPending}
          icon={CompletionIcon}
          busy={isCompletedPending}
          label={book.isCompleted ? messages.book.markAsNotCompleted : messages.book.markAsCompleted}
          onClick={onToggleCompleted}
        />
      ) : null}
      <LibraryMenuItem
        disabled={isFavoritePending}
        icon={FavoriteIcon}
        busy={isFavoritePending}
        label={book.isFavorite ? messages.book.removeFromFavorite : messages.book.addToFavorite}
        onClick={onToggleFavorite}
      />
      <LibraryMenuItem
        danger
        icon={Trash2}
        label={messages.book.deleteAction}
        onClick={onDelete}
      />
    </LibraryActionMenu>
  );
}
