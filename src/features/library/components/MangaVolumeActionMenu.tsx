import {type KeyboardEvent, type RefObject} from 'react';
import {createPortal} from 'react-dom';

import {Check, CheckCheck, Circle, CircleOff, Download} from 'lucide-react';
import {AnimatePresence, motion} from 'motion/react';

import {volumeBatch} from '../models/volumeCompletion';
import type {BookChapter, MangaVolumeItemActions} from '@/features/library/models/types';
import {messages} from '@/i18n';

import type {BookActionMenuPosition} from './useBookActionMenu';
import './mangaVolumeMenu.css';

interface MangaVolumeActionMenuProps {
  actions: MangaVolumeItemActions;
  volumes: BookChapter[];
  id: string;
  isOpen: boolean;
  menuRef: RefObject<HTMLDivElement | null>;
  onClose: (restoreFocus?: boolean) => void;
  position: BookActionMenuPosition;
  volume: BookChapter;
}

export function MangaVolumeActionMenu({
  actions,
  volumes,
  id,
  isOpen,
  menuRef,
  onClose,
  position,
  volume,
}: MangaVolumeActionMenuProps) {
  const batch = isOpen ? volumeBatch(volumes, volume.id) : null;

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
          aria-label={messages.book.volumeActionsFor(volume.title)}
          className="manga-volume-menu fixed z-[100] overflow-x-hidden overflow-y-auto text-sm"
          exit={{opacity: 0, scale: 0.98, y: -4}}
          id={id}
          initial={{opacity: 0, scale: 0.98, y: -4}}
          onKeyDown={handleKeyDown}
          role="menu"
          style={position}
          transition={{duration: 0.12, ease: 'easeOut'}}
        >
          <VolumeMenuItem
            busy={false}
            disabled={false}
            icon={Download}
            label={messages.book.downloadVolumeAction}
            onClick={() => {
              onClose();
              actions.onDownload(volume.id);
            }}
          />
          <VolumeMenuItem
            busy={actions.isPending}
            disabled={actions.isPending}
            icon={volume.isCompleted ? Circle : Check}
            label={volume.isCompleted
              ? messages.book.markVolumeAsNotCompleted
              : messages.book.markVolumeAsCompleted}
            onClick={() => {
              onClose();
              actions.onToggle(volume.id);
            }}
          />
          {batch && (
            <VolumeMenuItem
              busy={actions.isPending}
              disabled={actions.isPending || !batch.canMark}
              icon={CheckCheck}
              label={messages.book.markVolumesThroughCompleted(batch.range, batch.count)}
              onClick={() => {
                onClose();
                actions.onMarkThrough(volume.id);
              }}
            />
          )}
          {batch?.canClear ? (
            <VolumeMenuItem
              busy={actions.isPending}
              disabled={actions.isPending}
              icon={CircleOff}
              label={messages.book.markVolumesThroughNotCompleted(batch.range, batch.count)}
              onClick={() => {
                onClose();
                actions.onClearThrough(volume.id);
              }}
            />
          ) : null}
        </motion.div>
      ) : null}
    </AnimatePresence>,
    document.body,
  );
}

function VolumeMenuItem({
  busy,
  disabled,
  icon: Icon,
  label,
  onClick,
}: {
  busy: boolean;
  disabled: boolean;
  icon: typeof Check;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      aria-busy={busy}
      className="relative flex w-full items-center gap-3 py-2.5 text-left font-medium transition-colors hover:text-fg-primary disabled:cursor-not-allowed"
      disabled={disabled}
      onClick={onClick}
      role="menuitem"
      type="button"
    >
      <span className="grid h-5 w-5 shrink-0 place-items-center">
        <Icon size={18} strokeWidth={1.8} />
      </span>
      <span>{label}</span>
    </button>
  );
}
