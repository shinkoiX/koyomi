import {ChevronLeft, ChevronRight, Library} from 'lucide-react';
import {motion} from 'motion/react';

import {EmptyActionCard} from '@/components/shared/EmptyActionCard';
import {ShelfCoverCollage} from '@/features/library/components/ShelfCoverCollage';
import {useHomeShelfScroller} from '@/features/library/hooks/useHomeShelfScroller';
import type {ShelfCard} from '@/features/library/models/types';
import {messages} from '@/i18n';
import {themeClasses} from '@/theme/tokens';

export function HomeShelfSection({
  onOpenCreateShelf,
  onOpenShelf,
  onPrefetchShelf,
  onViewAllShelves,
  shelves,
}: {
  onOpenCreateShelf: () => void;
  onOpenShelf: (shelfId: string) => void;
  onPrefetchShelf: (shelfId: string) => void;
  onViewAllShelves: () => void;
  shelves: ShelfCard[];
}) {
  const scroller = useHomeShelfScroller(shelves);

  return (
    <section>
      <div className="mb-6 flex items-end justify-between gap-4">
        <h2 className="text-sm font-bold text-fg-primary">{messages.home.bookshelfCollections}</h2>
        <button
          className={`flex items-center gap-1 text-sm font-semibold ${themeClasses.accentLink}`}
          onClick={onViewAllShelves}
          type="button"
        >
          {messages.home.viewAll} <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      {shelves.length === 0 ? (
        <EmptyActionCard
          actionLabel={messages.home.createFirstShelf}
          icon={Library}
          onAction={onOpenCreateShelf}
          title={messages.home.emptyShelvesTitle}
        />
      ) : (
        <div className="relative">
          <ShelfScrollButton direction="left" scroller={scroller} />
          <ShelfScrollButton direction="right" scroller={scroller} />

          <div
            ref={scroller.scrollerRef}
            className="flex snap-x snap-mandatory gap-6 overflow-x-auto pb-4 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
          >
            {scroller.visibleShelves.map((shelf) => (
              <motion.button
                data-shelf-card="true"
                key={shelf.id}
                className="group flex w-32 shrink-0 snap-start flex-col gap-3 text-left md:w-40 lg:w-48"
                onFocus={() => onPrefetchShelf(shelf.id)}
                onClick={() => onOpenShelf(shelf.id)}
                onPointerEnter={() => onPrefetchShelf(shelf.id)}
                onTouchStart={() => onPrefetchShelf(shelf.id)}
                title={shelf.name}
                transition={{duration: 0.2}}
                type="button"
                whileHover={{y: -4}}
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
                  <h3
                    className="line-clamp-2 text-center text-sm font-semibold leading-snug text-fg-primary transition-colors group-hover:text-accent"
                    title={shelf.name}
                  >
                    {shelf.name}
                  </h3>
                  <p className={`mt-1 text-center text-[11px] font-medium ${themeClasses.textTertiary}`}>
                    {shelf.count} {messages.home.booksLabel}
                  </p>
                </div>
              </motion.button>
            ))}
            {scroller.hasMore ? (
              <div ref={scroller.sentinelRef} aria-hidden="true" className="h-1 w-1 shrink-0" />
            ) : null}
          </div>
        </div>
      )}
    </section>
  );
}

type ShelfScroller = ReturnType<typeof useHomeShelfScroller>;

function ShelfScrollButton({
  direction,
  scroller,
}: {
  direction: 'left' | 'right';
  scroller: ShelfScroller;
}) {
  const canScroll = direction === 'left' ? scroller.canScrollLeft : scroller.canScrollRight;

  if (!canScroll) {
    return null;
  }

  const Icon = direction === 'left' ? ChevronLeft : ChevronRight;
  const positionClassName = direction === 'left'
    ? 'left-0 -translate-x-[150%]'
    : 'right-0 translate-x-[150%]';

  return (
    <button
      aria-label={direction === 'left' ? messages.home.scrollShelvesLeft : messages.home.scrollShelvesRight}
      className={`absolute top-[38%] z-20 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full shadow-sm transition-opacity duration-200 md:inline-flex ${positionClassName} ${themeClasses.panel} ${scroller.activeControl === direction ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
      onBlur={() => scroller.scheduleControlsHide(180)}
      onClick={() => scroller.scroll(direction)}
      onFocus={() => scroller.showControl(direction)}
      onMouseEnter={() => scroller.showControl(direction)}
      onMouseLeave={() => scroller.scheduleControlsHide(180)}
      type="button"
    >
      <Icon className="h-4 w-4 text-fg-primary" />
    </button>
  );
}
