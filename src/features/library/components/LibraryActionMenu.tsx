import {type KeyboardEvent, type ReactNode, type RefObject} from 'react';
import {createPortal} from 'react-dom';

import type {LucideIcon} from 'lucide-react';
import {AnimatePresence, motion} from 'motion/react';

import type {BookActionMenuPosition} from './useBookActionMenu';
import './libraryActionMenu.css';

export interface ActionMenuProps {
  id: string;
  isOpen: boolean;
  menuRef: RefObject<HTMLDivElement | null>;
  onClose: (restoreFocus?: boolean) => void;
  position: BookActionMenuPosition;
}

export function LibraryActionMenu({
  children, id, isOpen, label, menuRef, onClose, position,
}: ActionMenuProps & {children: ReactNode; label: string}) {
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
          aria-label={label}
          className="library-action-menu fixed z-[100] overflow-x-hidden overflow-y-auto"
          exit={{opacity: 0, scale: 0.98, y: -4}}
          id={id}
          initial={{opacity: 0, scale: 0.98, y: -4}}
          onKeyDown={handleKeyDown}
          role="menu"
          style={position}
          transition={{duration: 0.12, ease: 'easeOut'}}
        >
          {children}
        </motion.div>
      ) : null}
    </AnimatePresence>,
    document.body,
  );
}

export function LibraryMenuItem({
  busy = false,
  danger = false,
  disabled = false,
  icon: Icon,
  label,
  onClick,
}: {
  busy?: boolean;
  danger?: boolean;
  disabled?: boolean;
  icon: LucideIcon;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      aria-busy={busy}
      className="relative flex w-full items-center gap-2 text-left font-medium transition-colors disabled:cursor-not-allowed"
      data-danger={danger || undefined}
      disabled={disabled}
      onClick={onClick}
      role="menuitem"
      type="button"
    >
      <span className="grid h-4 w-4 shrink-0 place-items-center">
        <Icon size={16} strokeWidth={1.8} />
      </span>
      <span>{label}</span>
    </button>
  );
}
