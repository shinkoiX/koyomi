import type {SeriesBook} from '@shared/library/bookNavigation.js';
import {CoverImage} from '@/components/shared/CoverImage';
import {messages} from '@/i18n';
import {BookCaption} from './BookCaption';
import type {BookChapter, MangaVolumeItemActions} from '../models/types';
import {BookCompletionBadge} from './BookCompletionBadge';
import {VolumeCover} from './VolumeCover';

interface CoverCardProps {
  current?: boolean;
  seriesTitle?: string;
  item: BookChapter | SeriesBook;
  onSelect: (id: string) => void;
}

export function SeriesCoverCard({current, item, onSelect, seriesTitle}: CoverCardProps) {
  const pageCount = 'pageCount' in item && item.pageCount != null ? messages.book.pageCount(item.pageCount) : undefined;
  return (
    <button
      aria-current={current || undefined}
      aria-disabled={current || undefined}
      className="group block w-full text-left aria-current:cursor-default"
      onClick={current ? undefined : () => onSelect(item.id)}
      title={item.title}
      type="button"
    >
      <span className="relative block aspect-[2/3] w-full overflow-hidden rounded-lg">
        <CoverImage cover={item.coverThumbnail} imageClassName="h-full w-full object-cover" title={item.title} />
        {'isCompleted' in item && item.isCompleted && <BookCompletionBadge className="absolute left-1 top-1" />}
      </span>
      <span className="mt-2 block min-w-0">
        <BookCaption
          title={item.title}
          volume={item.volume}
          compact={seriesTitle == null}
          seriesTitle={seriesTitle}
          current={current}
          detail={pageCount}
        />
      </span>
    </button>
  );
}

export function MangaVolumeCard({actions, current, onSelect, seriesTitle, volume, volumes}: {
  current?: boolean;
  seriesTitle?: string;
  actions: MangaVolumeItemActions;
  onSelect: (id: string) => void;
  volume: BookChapter;
  volumes: BookChapter[];
}) {
  return (
    <VolumeCover actions={actions} volume={volume} volumes={volumes}>
      <SeriesCoverCard
        current={current}
        item={volume}
        onSelect={onSelect}
        seriesTitle={seriesTitle == null ? undefined : volume.metadata?.title ?? seriesTitle}
      />
    </VolumeCover>
  );
}
