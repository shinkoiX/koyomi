import {useRef} from 'react';

import {Ellipsis} from 'lucide-react';

import {CoverImage} from '@/components/shared/CoverImage';
import {BookCompletionBadge} from '@/features/library/components/BookCompletionBadge';
import {MangaVolumeActionMenu} from '@/features/library/components/MangaVolumeActionMenu';
import type {BookChapter, MangaVolumeItemActions} from '@/features/library/models/types';
import {messages} from '@/i18n';
import {themeClasses} from '@/theme/tokens';

import {useBookActionMenu} from './useBookActionMenu';

interface VolumeCoverGridProps {
  actions: MangaVolumeItemActions;
  onSelectVolume: (volumeId: string) => void;
  volumes: BookChapter[];
}

export function VolumeCoverGrid({actions, onSelectVolume, volumes}: VolumeCoverGridProps) {
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
      {volumes.map((volume, index) => (
        <MangaVolumeCoverCard
          actions={actions}
          canClearThrough={volumes.slice(0, index + 1).some((candidate) => candidate.isCompleted)}
          canMarkThrough={volumes.slice(0, index + 1).some((candidate) => !candidate.isCompleted)}
          key={volume.id}
          onSelectVolume={onSelectVolume}
          volume={volume}
        />
      ))}
    </div>
  );
}

function MangaVolumeCoverCard({
  actions,
  canClearThrough,
  canMarkThrough,
  onSelectVolume,
  volume,
}: {
  actions: MangaVolumeItemActions;
  canClearThrough: boolean;
  canMarkThrough: boolean;
  key?: string;
  onSelectVolume: (volumeId: string) => void;
  volume: BookChapter;
}) {
  const itemRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const actionMenu = useBookActionMenu({cardRef: itemRef, triggerRef});

  return (
    <div
      {...actionMenu.cardInteractionProps}
      ref={itemRef}
      className="manga-volume-item group min-w-0 touch-pan-y select-none"
      data-menu-open={actionMenu.isOpen}
      onDragStart={(event) => event.preventDefault()}
    >
      <div className={`long-press-selection-surface relative aspect-[2/3] overflow-hidden rounded-lg ${themeClasses.panel}`}>
        <button
          className="absolute inset-0 w-full text-left"
          onClick={() => onSelectVolume(volume.id)}
          type="button"
        >
          <div className="cover-hover-content relative h-full w-full">
            <CoverImage
              cover={volume.coverThumbnail}
              imageClassName="h-full w-full object-cover"
              title={volume.title}
            />
            {volume.isCompleted ? (
              <BookCompletionBadge className="pointer-events-none absolute left-2.5 top-2.5 z-10" />
            ) : null}
          </div>
        </button>
        <button
          ref={triggerRef}
          aria-controls={actionMenu.menuId}
          aria-expanded={actionMenu.isOpen}
          aria-haspopup="menu"
          aria-label={messages.book.volumeActionsFor(volume.title)}
          className={`manga-volume-action-trigger absolute bottom-2.5 right-2.5 flex h-8 w-8 items-center justify-center rounded-full shadow-lg ${themeClasses.floatingMenuTrigger}`}
          onClick={actionMenu.handleTriggerClick}
          onPointerDown={(event) => event.stopPropagation()}
          type="button"
        >
          <Ellipsis className="h-4 w-4" />
        </button>
      </div>
      <button
        className="mt-2 flex min-h-5 w-full items-baseline gap-2 text-left text-sm font-semibold leading-5 text-fg-primary transition-colors group-hover:text-accent"
        onClick={() => onSelectVolume(volume.id)}
        title={volume.title}
        type="button"
      >
        <span className="min-w-0 flex-1 truncate">{volume.title}</span>
        {volume.pageCount !== undefined ? (
          <span className={`shrink-0 text-xs font-medium ${themeClasses.textSecondary}`}>
            {messages.book.pageCount(volume.pageCount)}
          </span>
        ) : null}
      </button>
      <MangaVolumeActionMenu
        view="covers"
        actions={actions}
        canClearThrough={canClearThrough}
        canMarkThrough={canMarkThrough}
        id={actionMenu.menuId}
        isOpen={actionMenu.isOpen}
        menuRef={actionMenu.menuRef}
        onClose={actionMenu.closeMenu}
        position={actionMenu.position}
        volume={volume}
      />
    </div>
  );
}
