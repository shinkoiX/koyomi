import {useMemo} from 'react';

import {ArrowLeft, Library} from 'lucide-react';
import {motion} from 'motion/react';

import {EmptyActionCard} from '@/components/shared/EmptyActionCard';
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
    <motion.div
      animate={{opacity: 1, y: 0}}
      className="space-y-8"
      exit={{opacity: 0, y: -12}}
      initial={{opacity: 0, y: 12}}
      transition={{duration: 0.3, ease: 'easeOut'}}
    >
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
              <motion.button
                key={shelf.id}
                animate={{opacity: 1, y: 0}}
                className="group flex cursor-pointer flex-col gap-3 text-left"
                initial={{opacity: 0, y: 10}}
                onFocus={() => onPrefetchShelf(shelf.id)}
                onClick={() => onOpenShelf(shelf.id)}
                onPointerEnter={() => onPrefetchShelf(shelf.id)}
                onTouchStart={() => onPrefetchShelf(shelf.id)}
                title={shelf.name}
                transition={{duration: 0.25, delay: index * 0.03}}
                type="button"
                whileHover={{y: -4}}
              >
                <div className={`relative aspect-[2/3] overflow-hidden rounded-lg ${themeClasses.panel}`}>
                  <ShelfCoverCollage
                    cover={shelf.cover}
                    covers={shelf.covers}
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
              </motion.button>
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
    </motion.div>
  );
}
