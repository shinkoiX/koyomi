import {useEffect, useRef, useState, type RefObject} from 'react';
import {createPortal} from 'react-dom';

import {
  Circle,
  CircleCheck,
  Ellipsis,
  Heart,
  HeartOff,
  ListChecks,
  ListX,
  Trash2,
  X,
} from 'lucide-react';
import {AnimatePresence, motion} from 'motion/react';

import {BookDeleteDialog} from '@/features/library/components/BookDeleteDialog';
import {useBookSelectionActions} from '@/features/library/hooks/useBookSelectionActions';
import type {BookCardActions} from '@/features/library/models/types';
import {messages} from '@/i18n';
import {themeClasses} from '@/theme/tokens';

export function BookSelectionBar({
  actions,
}: {
  actions: BookCardActions;
}) {
  const viewModel = useBookSelectionActions(actions);
  const moreMenuRef = useRef<HTMLDivElement | null>(null);
  const moreTriggerRef = useRef<HTMLButtonElement | null>(null);
  const [isMoreMenuOpen, setIsMoreMenuOpen] = useState(false);
  const favoriteLabel = viewModel.allFavorite
    ? messages.book.removeSelectionFromFavorite
    : messages.book.addSelectionToFavorite;
  const completionLabel = viewModel.allCompleted
    ? messages.book.markSelectionAsNotCompleted
    : messages.book.markSelectionAsCompleted;
  const FavoriteIcon = viewModel.allFavorite ? HeartOff : Heart;
  const CompletionIcon = viewModel.allCompleted ? Circle : CircleCheck;
  const CurrentPageIcon = viewModel.isCurrentPageSelected ? ListX : ListChecks;
  const currentPageLabel = viewModel.isCurrentPageSelected
    ? messages.book.deselectAll
    : messages.book.selectCurrentPage;

  useEffect(() => {
    if (!viewModel.isActive) {
      setIsMoreMenuOpen(false);
    }
  }, [viewModel.isActive]);

  useEffect(() => {
    if (!isMoreMenuOpen) {
      return;
    }

    function closeOnOutsidePointerDown(event: PointerEvent) {
      if (
        event.target instanceof Node
        && (moreMenuRef.current?.contains(event.target) || moreTriggerRef.current?.contains(event.target))
      ) {
        return;
      }

      setIsMoreMenuOpen(false);
    }

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsMoreMenuOpen(false);
        moreTriggerRef.current?.focus();
      }
    }

    window.addEventListener('pointerdown', closeOnOutsidePointerDown);
    window.addEventListener('keydown', closeOnEscape);

    return () => {
      window.removeEventListener('pointerdown', closeOnOutsidePointerDown);
      window.removeEventListener('keydown', closeOnEscape);
    };
  }, [isMoreMenuOpen]);

  function handleOpenDeleteDialog() {
    setIsMoreMenuOpen(false);
    viewModel.openDeleteDialog();
  }

  return createPortal(
    <>
      <AnimatePresence>
        {viewModel.isActive ? (
          <motion.div
            animate={{opacity: 1, scale: 1, y: 0}}
            aria-label={messages.book.selectedCount(viewModel.books.length)}
            className="fixed bottom-[calc(env(safe-area-inset-bottom)+1rem)] left-1/2 z-[70] h-16 w-[calc(100%_-_2rem)] max-w-md -translate-x-1/2"
            exit={{opacity: 0, scale: 0.98, y: 16}}
            initial={{opacity: 0, scale: 0.98, y: 16}}
            role="toolbar"
            transition={{duration: 0.18, ease: 'easeOut'}}
          >
            <SelectionCapsuleBackground />

            <div className="relative flex h-full items-center gap-1 px-2">
              <SelectionActionButton
                disabled={viewModel.activeAction !== null}
                icon={X}
                label={messages.book.clearSelection}
                onClick={viewModel.clearSelection}
              />

              <span className="min-w-0 flex-1 truncate px-2 text-sm font-semibold text-fg-primary">
                {messages.book.selectedCount(viewModel.books.length)}
              </span>

              <SelectionActionButton
                disabled={viewModel.activeAction !== null}
                icon={FavoriteIcon}
                isBusy={viewModel.activeAction === 'favorite'}
                label={favoriteLabel}
                onClick={() => void viewModel.toggleFavorite()}
              />
              <SelectionActionButton
                disabled={viewModel.activeAction !== null}
                icon={CompletionIcon}
                isBusy={viewModel.activeAction === 'completion'}
                label={completionLabel}
                onClick={() => void viewModel.toggleCompleted()}
              />

              <div className="relative">
                <SelectionActionButton
                  buttonRef={moreTriggerRef}
                  disabled={viewModel.activeAction !== null}
                  expanded={isMoreMenuOpen}
                  icon={Ellipsis}
                  label={messages.book.selectionMoreActions}
                  onClick={() => setIsMoreMenuOpen((current) => !current)}
                />

                {isMoreMenuOpen ? (
                  <div
                    ref={moreMenuRef}
                    className={`absolute bottom-[calc(100%+0.75rem)] right-0 w-52 rounded-xl p-1.5 text-sm ${themeClasses.floatingPanel}`}
                    role="menu"
                  >
                    <button
                      className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left font-medium text-fg-secondary transition-colors hover:bg-surface hover:text-fg-primary"
                      onClick={() => {
                        viewModel.toggleCurrentPage();
                        setIsMoreMenuOpen(false);
                      }}
                      role="menuitem"
                      type="button"
                    >
                      <CurrentPageIcon className="h-4 w-4" />
                      <span>{currentPageLabel}</span>
                    </button>
                    <button
                      className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left font-medium text-danger transition-colors hover:bg-danger-soft"
                      onClick={handleOpenDeleteDialog}
                      role="menuitem"
                      type="button"
                    >
                      <Trash2 className="h-4 w-4" />
                      <span>{messages.book.deleteSelectionAction}</span>
                    </button>
                  </div>
                ) : null}
              </div>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <BookDeleteDialog
        description={messages.book.deleteSelectionDescription}
        error={viewModel.deleteError}
        isDeleting={viewModel.activeAction === 'delete'}
        isOpen={viewModel.isDeleteDialogOpen}
        onClose={viewModel.closeDeleteDialog}
        onDelete={viewModel.deleteSelection}
        title={messages.book.deleteSelectionTitle(viewModel.books.length)}
      />
    </>,
    document.body,
  );
}

function SelectionCapsuleBackground() {
  return (
    <svg
      aria-hidden="true"
      className="absolute inset-0 h-full w-full"
      preserveAspectRatio="none"
      viewBox="0 0 448 64"
    >
      <rect
        fill="var(--color-surface-muted)"
        fillOpacity="0.98"
        height="62"
        rx="31"
        stroke="var(--color-border-strong)"
        strokeWidth="1.5"
        width="446"
        x="1"
        y="1"
      />
    </svg>
  );
}

function SelectionActionButton({
  buttonRef,
  disabled,
  expanded,
  icon: Icon,
  isBusy = false,
  label,
  onClick,
}: {
  buttonRef?: RefObject<HTMLButtonElement | null>;
  disabled: boolean;
  expanded?: boolean;
  icon: typeof X;
  isBusy?: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      ref={buttonRef}
      aria-busy={isBusy}
      aria-expanded={expanded}
      aria-label={label}
      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-fg-secondary transition-colors hover:bg-surface-muted hover:text-fg-primary disabled:cursor-not-allowed disabled:opacity-40"
      disabled={disabled}
      onClick={onClick}
      title={label}
      type="button"
    >
      <Icon className="h-5 w-5" />
    </button>
  );
}
