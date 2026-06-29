import {CoverImage} from '@/components/shared/CoverImage';
import type {BookChapter} from '@/features/library/models/types';
import {messages} from '@/i18n';
import {themeClasses} from '@/theme/tokens';

interface VolumeCoverGridProps {
  onSelectVolume: (volumeId: string) => void;
  volumes: BookChapter[];
}

export function VolumeCoverGrid({onSelectVolume, volumes}: VolumeCoverGridProps) {
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
      {volumes.map((volume) => (
        <div className="group min-w-0" key={volume.id}>
          <button
            className={`relative aspect-[2/3] w-full overflow-hidden rounded-lg text-left transition-transform duration-300 hover:-translate-y-0.5 ${themeClasses.panel}`}
            onClick={() => onSelectVolume(volume.id)}
            type="button"
          >
            <CoverImage
              cover={volume.coverThumbnail}
              imageClassName="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
              title={volume.title}
            />
          </button>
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
        </div>
      ))}
    </div>
  );
}
