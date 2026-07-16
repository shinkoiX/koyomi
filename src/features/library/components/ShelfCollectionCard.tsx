import {useCallback} from 'react';

import {FolderOpen} from 'lucide-react';

import {CoverSlideshow} from '@/components/shared/CoverSlideshow';
import {libraryGateway} from '@/services/library/libraryGateway';
import {themeClasses} from '@/theme/tokens';

import type {ShelfCollectionSummary} from '../models/types';

interface ShelfCollectionCardProps {
  collection: ShelfCollectionSummary;
  index?: number;
  onOpenCollection: (collection: ShelfCollectionSummary) => void;
  onPrefetchCollection?: (collection: ShelfCollectionSummary) => void;
  shelfId: string;
  slideshowPlaybackSeed?: number;
}

export function ShelfCollectionCard({
  collection,
  index = 0,
  onOpenCollection,
  onPrefetchCollection,
  shelfId,
  slideshowPlaybackSeed,
}: ShelfCollectionCardProps) {
  const loadNextCovers = useCallback(async (count: number) => {
    const batch = await libraryGateway.getShelfCollectionCoverPreviewBatch(shelfId, collection.id, {count});
    return batch.covers;
  }, [collection.id, shelfId]);

  return (
    <div className="group flex flex-col gap-3" data-index={index}>
      <button
        className={`relative aspect-[2/3] cursor-pointer overflow-hidden rounded-lg ${themeClasses.panel}`}
        onFocus={() => onPrefetchCollection?.(collection)}
        onClick={() => onOpenCollection(collection)}
        onPointerEnter={() => onPrefetchCollection?.(collection)}
        onTouchStart={() => onPrefetchCollection?.(collection)}
        title={collection.name}
        type="button"
      >
        <CoverSlideshow
          cover={collection.cover}
          covers={collection.covers}
          className="h-full w-full transition-transform duration-500 group-hover:scale-105"
          loadNextCovers={loadNextCovers}
          playbackSeed={slideshowPlaybackSeed}
          staggerIndex={index}
          title={collection.name}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-overlay/75 via-overlay/20 to-transparent transition-colors duration-300 group-hover:from-overlay/80" />
        <div className="absolute left-3 top-3 rounded-full bg-overlay/60 px-2.5 py-1 text-[11px] font-semibold text-surface backdrop-blur-sm">
          {collection.bookCount}
        </div>
        <div className="absolute right-3 top-3 rounded-full bg-overlay/50 p-2 text-surface backdrop-blur-sm">
          <FolderOpen className="h-4 w-4" />
        </div>
        <div className="absolute inset-x-0 bottom-0 p-4 text-left text-surface">
          <div className="line-clamp-2 text-sm font-semibold leading-snug" title={collection.name}>{collection.name}</div>
        </div>
      </button>
    </div>
  );
}
