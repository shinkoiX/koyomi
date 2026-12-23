import type {SeriesBook} from '@shared/library/bookNavigation.js';
import {CoverImage} from '@/components/shared/CoverImage';
import {messages} from '@/i18n';
import type {BookChapter, MangaVolumeItemActions} from '../models/types';
import {BookCompletionBadge} from './BookCompletionBadge';
import {VolumeCover} from './VolumeCover';

interface CoverCardProps {
  item: BookChapter | SeriesBook;
  onSelect: (id: string) => void;
}

export function SeriesCoverCard({item, onSelect}: CoverCardProps) {
  const position = 'position' in item ? item.position : undefined;
  const label = position == null ? item.title : `${messages.book.volumeLabel} ${position}`;
  return (
    <button className="group block w-full text-left" onClick={() => onSelect(item.id)} title={item.title} type="button">
      <span className="relative block aspect-[2/3] w-full overflow-hidden rounded-lg">
        <CoverImage cover={item.coverThumbnail} imageClassName="h-full w-full object-cover" title={item.title} />
        {'isCompleted' in item && item.isCompleted && <BookCompletionBadge className="absolute left-1 top-1" />}
      </span>
      <span className="mt-2 block min-w-0">
        <span className="line-clamp-2 break-words text-sm font-semibold text-fg-primary group-hover:text-accent">{label}</span>
        {'pageCount' in item && item.pageCount != null && (
          <span className="text-xs text-fg-secondary">{messages.book.pageCount(item.pageCount)}</span>
        )}
      </span>
    </button>
  );
}

export function MangaVolumeCard({actions, onSelect, volume, volumes}: {
  actions: MangaVolumeItemActions;
  onSelect: (id: string) => void;
  volume: BookChapter;
  volumes: BookChapter[];
}) {
  return (
    <VolumeCover actions={actions} volume={volume} volumes={volumes}>
      <SeriesCoverCard item={volume} onSelect={onSelect} />
    </VolumeCover>
  );
}
