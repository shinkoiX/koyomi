import {useRef, type ReactNode} from 'react';
import {Ellipsis} from 'lucide-react';

import type {BookChapter, MangaVolumeItemActions} from '@/features/library/models/types';
import {messages} from '@/i18n';
import {themeClasses} from '@/theme/tokens';
import {MangaVolumeActionMenu} from './MangaVolumeActionMenu';
import {useBookActionMenu} from './useBookActionMenu';
import type {BookContentView} from './BookContentViewToggle';

export function VolumeCover({actions, children, volume, volumes, view = 'covers'}: {
  actions: MangaVolumeItemActions;
  children: ReactNode;
  volume: BookChapter;
  volumes: BookChapter[];
  view?: BookContentView;
}) {
  const cardRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menu = useBookActionMenu({cardRef, triggerRef});
  const through = volumes.slice(0, volume.order + 1);
  return (
    <div
      {...menu.cardInteractionProps}
      ref={cardRef}
      className="manga-volume-item long-press-selection-surface relative select-none"
      data-menu-open={menu.isOpen}
      onDragStart={(event) => event.preventDefault()}
    >
      {children}
      <button
        ref={triggerRef}
        aria-controls={menu.menuId}
        aria-expanded={menu.isOpen}
        aria-haspopup="menu"
        aria-label={messages.book.volumeActionsFor(volume.title)}
        className={`manga-volume-action-trigger absolute right-1 top-1 flex h-8 w-8 items-center justify-center rounded-full shadow-lg ${themeClasses.floatingMenuTrigger}`}
        onClick={menu.handleTriggerClick}
        onPointerDown={(event) => event.stopPropagation()}
        type="button"
      >
        <Ellipsis className="h-4 w-4" />
      </button>
      <MangaVolumeActionMenu
        actions={actions}
        canClearThrough={through.some((item) => item.isCompleted)}
        canMarkThrough={through.some((item) => !item.isCompleted)}
        id={menu.menuId}
        isOpen={menu.isOpen}
        menuRef={menu.menuRef}
        onClose={menu.closeMenu}
        position={menu.position}
        view={view}
        volume={volume}
      />
    </div>
  );
}
