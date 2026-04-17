import {FolderOpen} from 'lucide-react';

import {CoverImage} from '@/components/shared/CoverImage';
import {messages} from '@/i18n';
import {themeClasses} from '@/theme/tokens';

import type {ShelfCollectionSummary} from '../models/types';

interface ShelfCollectionCardProps {
  collection: ShelfCollectionSummary;
  index?: number;
  onOpenCollection: (collection: ShelfCollectionSummary) => void;
}

export function ShelfCollectionCard({
  collection,
  index = 0,
  onOpenCollection,
}: ShelfCollectionCardProps) {
  return (
    <div className="group flex flex-col gap-3" data-index={index}>
      <button
        className={`relative aspect-[2/3] cursor-pointer overflow-hidden rounded-lg ${themeClasses.panel}`}
        onClick={() => onOpenCollection(collection)}
        type="button"
      >
        <CoverImage
          cover={collection.cover}
          imageClassName="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          title={collection.name}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent transition-colors duration-300 group-hover:from-black/80" />
        <div className="absolute left-3 top-3 rounded-full bg-black/60 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-sm">
          {collection.bookCount}
        </div>
        <div className="absolute right-3 top-3 rounded-full bg-black/50 p-2 text-white backdrop-blur-sm">
          <FolderOpen className="h-4 w-4" />
        </div>
        <div className="absolute inset-x-0 bottom-0 p-4 text-left text-white">
          <div className="line-clamp-2 text-sm font-semibold leading-snug">{collection.name}</div>
          <div className="mt-2 text-[11px] font-medium text-white/80">
            {formatCollectionSourceLabel(collection.sourceType)}
          </div>
        </div>
      </button>
    </div>
  );
}

function formatCollectionSourceLabel(sourceType: ShelfCollectionSummary['sourceType']) {
  return sourceType === 'upload'
    ? messages.shelf.collectionSourceUploads
    : messages.shelf.collectionSourceWatched;
}
