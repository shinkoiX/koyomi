import {Check, CheckCheck, Circle, CircleOff, Download} from 'lucide-react';

import {volumeBatch} from '../models/volumeCompletion';
import type {BookChapter, MangaVolumeItemActions} from '@/features/library/models/types';
import {messages} from '@/i18n';

import {LibraryActionMenu, LibraryMenuItem, type ActionMenuProps} from './LibraryActionMenu';

interface MangaVolumeActionMenuProps extends ActionMenuProps {
  actions: MangaVolumeItemActions;
  volumes: BookChapter[];
  volume: BookChapter;
}

export function MangaVolumeActionMenu({
  actions,
  volumes,
  volume,
  ...menu
}: MangaVolumeActionMenuProps) {
  const batch = menu.isOpen ? volumeBatch(volumes, volume.id) : null;

  return (
    <LibraryActionMenu {...menu} label={messages.book.volumeActionsFor(volume.title)}>
      <LibraryMenuItem
        icon={Download}
        label={messages.book.downloadVolumeAction}
        onClick={() => {
          menu.onClose();
          actions.onDownload(volume.id);
        }}
      />
      <LibraryMenuItem
        busy={actions.isPending}
        disabled={actions.isPending}
        icon={volume.isCompleted ? Circle : Check}
        label={volume.isCompleted
          ? messages.book.markVolumeAsNotCompleted
          : messages.book.markVolumeAsCompleted}
        onClick={() => {
          menu.onClose();
          actions.onToggle(volume.id);
        }}
      />
      {batch && (
        <LibraryMenuItem
          busy={actions.isPending}
          disabled={actions.isPending || !batch.canMark}
          icon={CheckCheck}
          label={messages.book.markVolumesThroughCompleted(batch.range, batch.count)}
          onClick={() => {
            menu.onClose();
            actions.onMarkThrough(volume.id);
          }}
        />
      )}
      {batch?.canClear ? (
        <LibraryMenuItem
          busy={actions.isPending}
          disabled={actions.isPending}
          icon={CircleOff}
          label={messages.book.markVolumesThroughNotCompleted(batch.range, batch.count)}
          onClick={() => {
            menu.onClose();
            actions.onClearThrough(volume.id);
          }}
        />
      ) : null}
    </LibraryActionMenu>
  );
}
