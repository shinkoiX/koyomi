import {useBookChapters} from '../hooks/useBookChapters';
import {useMangaVolumeItems} from '../hooks/useMangaVolumeItems';
import type {MangaVolumeMutationActions} from '../models/types';
import {messages} from '@/i18n';
import {CollectionGrid} from './CollectionGrid';
import {MangaVolumeCard} from './SeriesCoverCard';

export function MangaSeriesGrid({bookId, mutations, onSelect, refreshVersion, seriesTitle}: {
  bookId: string;
  mutations: MangaVolumeMutationActions;
  onSelect: (volumeId: string) => void;
  refreshVersion: number;
  seriesTitle: string;
}) {
  const content = useBookChapters({
    bookId, enabled: true, loadFailedMessage: messages.book.volumesLoadFailed, refreshVersion,
  });
  const {items, actions} = useMangaVolumeItems(bookId, content.chapters, mutations);

  if (content.error) {
    return (
      <div className="flex items-center gap-4 text-sm text-fg-secondary">
        {content.error}
        <button className="font-semibold text-accent" onClick={content.retry} type="button">{messages.common.retry}</button>
      </div>
    );
  }
  if (content.isLoading) return <p className="text-sm text-fg-secondary">{messages.book.volumesLoading}</p>;
  return (
    <CollectionGrid
      items={items}
      stateKey={`volumes:${bookId}`}
      renderItem={(volume) => (
        <MangaVolumeCard
          actions={actions}
          onSelect={onSelect}
          seriesTitle={seriesTitle}
          volume={volume}
          volumes={items}
        />
      )}
    />
  );
}
