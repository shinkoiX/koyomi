import {useMemo} from 'react';

import {ArrowLeft, Library} from 'lucide-react';

import {EmptyActionCard} from '@/components/shared/EmptyActionCard';
import {CatalogGridItem} from '@/features/library/components/CatalogGridItem';
import {ShelfCoverCollage} from '@/features/library/components/ShelfCoverCollage';
import {useIncrementalVisibleItems} from '@/features/library/hooks/useIncrementalVisibleItems';
import {messages} from '@/i18n';
import {themeClasses} from '@/theme/tokens';

import type {ShelfCard} from '../models/types';

interface BookshelfCollectionsViewProps {
  shelves: ShelfCard[];
  onBack: () => void;
  onOpenCreateShelf: () => void;
  onOpenShelf: (shelfId: string) => void;
  onPrefetchShelf: (shelfId: string) => void;
}

export function BookshelfCollectionsView({
  shelves,
  onBack,
  onOpenCreateShelf,
  onOpenShelf,
  onPrefetchShelf,
}: BookshelfCollectionsViewProps) {
  const shelfResetKey = useMemo(() => shelves.map((shelf) => shelf.id).join('|'), [shelves]);
  const {
    hasMore: hasMoreShelves,
    sentinelRef: shelfSentinelRef,
    visibleItems: visibleShelves,
  } = useIncrementalVisibleItems({
    incrementCount: 30,
    initialCount: 30,
    items: shelves,
    resetKey: shelfResetKey,
    stateKey: 'bookshelf-collections',
  });

  return (
    <div className="space-y-8">
      <div className="mb-10 flex items-center gap-4">
        <button
          aria-label={messages.common.back}
          className={`-ml-2 rounded-full p-2 transition-colors hover:bg-surface-muted hover:text-fg-primary ${themeClasses.textTertiary}`}
          onClick={onBack}
          type="button"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>

        <div>
          <h1 className="text-3xl font-bold tracking-tight text-fg-primary">{messages.home.bookshelfCollections}</h1>
        </div>
      </div>

      {shelves.length > 0 ? (
        <>
          <div className="grid grid-cols-2 gap-6 md:grid-cols-3 lg:grid-cols-5">
            {visibleShelves.map((shelf, index) => (
              <CatalogGridItem key={shelf.id} index={index}>
                <button
                  className="group flex w-full cursor-pointer flex-col gap-3 text-left transition-transform duration-200 hover:-translate-y-1"
                  onFocus={() => onPrefetchShelf(shelf.id)}
                  onClick={() => onOpenShelf(shelf.id)}
                  onPointerEnter={() => onPrefetchShelf(shelf.id)}
                  onTouchStart={() => onPrefetchShelf(shelf.id)}
                  title={shelf.name}
                  type="button"
                >
                  <div className={`relative aspect-[2/3] w-full overflow-hidden rounded-lg ${themeClasses.panel}`}>
                    <ShelfCoverCollage
                      cover={shelf.cover}
                      covers={shelf.covers}
                      hasRotation={shelf.hasCoverRotation}
                      className="h-full w-full transition-transform duration-500 group-hover:scale-105"
                      shelfId={shelf.id}
                      title={shelf.name}
                    />
                    <div className="absolute inset-0 bg-overlay/10 transition-colors duration-300 group-hover:bg-overlay/0" />
                  </div>

                  <div className="flex flex-col px-1">
                    <h2
                      className="line-clamp-2 text-center text-sm font-semibold leading-snug text-fg-primary transition-colors group-hover:text-accent"
                      title={shelf.name}
                    >
                      {shelf.name}
                    </h2>
                    <p className={`mt-1 text-center text-[11px] font-medium ${themeClasses.textTertiary}`}>
                      {shelf.count} {messages.home.booksLabel}
                    </p>
                  </div>
                </button>
              </CatalogGridItem>
            ))}
          </div>
          {hasMoreShelves ? <div ref={shelfSentinelRef} aria-hidden="true" className="h-1" /> : null}
        </>
      ) : (
        <EmptyActionCard
          actionLabel={messages.home.createFirstShelf}
          icon={Library}
          onAction={onOpenCreateShelf}
          title={messages.home.emptyShelvesTitle}
        />
      )}
    </div>
  );
}
