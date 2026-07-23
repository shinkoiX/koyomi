import {Settings, Upload} from 'lucide-react';

import {ShelfCoverCollage} from '@/features/library/components/ShelfCoverCollage';
import {messages} from '@/i18n';
import {getShelfBookTypeLabel, type ShelfListItem} from '@/features/settings/models/shelfManagement';
import {themeClasses} from '@/theme/tokens';

import {IconOverlayButton} from './SettingsPrimitives';

interface ShelfGridProps {
  onOpenSettings: (shelfId: string) => void;
  onOpenUpload: (shelfId: string) => void;
  shelves: ShelfListItem[];
}

export function ShelfGrid({shelves, onOpenSettings, onOpenUpload}: ShelfGridProps) {
  return (
    <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3">
      {shelves.map((shelf) => (
        <div key={shelf.id} className="group flex cursor-pointer flex-col items-center">
          <div className="relative mb-4 aspect-[3/2] w-full overflow-hidden rounded-2xl bg-surface-muted shadow-sm transition-all group-hover:shadow-md">
            <ShelfCoverCollage
              cover={shelf.cover}
              covers={shelf.covers}
              hasRotation={shelf.hasCoverRotation}
              className="h-full w-full"
              shelfId={shelf.id}
              title={shelf.name}
              variant="landscape"
            />
            <div className="absolute inset-0 bg-overlay/35 transition-colors group-hover:bg-overlay/45" />
            <h4 className="absolute inset-0 flex items-center justify-center px-4 text-center text-2xl font-bold tracking-wide text-surface drop-shadow-md">
              {shelf.name}
            </h4>
            <div className="absolute right-3 top-3 z-20 flex gap-2 opacity-100 transition-all md:invisible md:opacity-0 md:group-hover:visible md:group-hover:opacity-100">
              <IconOverlayButton
                icon={Upload}
                label={messages.settings.shelfActions.upload}
                onClick={() => onOpenUpload(shelf.id)}
              />
              <IconOverlayButton
                icon={Settings}
                label={messages.settings.shelfActions.settings}
                onClick={() => onOpenSettings(shelf.id)}
              />
            </div>
          </div>

          <div className="w-full text-center">
            <h5 className="text-base font-medium text-fg-primary">{shelf.name}</h5>
            <p className={`mt-0.5 text-sm ${themeClasses.textSecondary}`}>
              {getShelfBookTypeLabel(shelf.bookType)} · {shelf.count} {messages.home.booksLabel}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
}
