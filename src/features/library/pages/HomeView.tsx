import {useEffect, useMemo, useRef, useState} from 'react';

import {ChevronLeft, ChevronRight, Library} from 'lucide-react';
import {motion} from 'motion/react';

import {CoverImage} from '@/components/shared/CoverImage';
import {BookCompletionBadge} from '@/features/library/components/BookCompletionBadge';
import {EmptyActionCard} from '@/components/shared/EmptyActionCard';
import {HorizontalScroller} from '@/components/shared/HorizontalScroller';
import {warmImageUrls} from '@/components/shared/imageWarmCache';
import {ShelfCoverCollage} from '@/features/library/components/ShelfCoverCollage';
import {useIncrementalVisibleItems} from '@/features/library/hooks/useIncrementalVisibleItems';
import {selectBookListCover} from '@/features/library/models/coverPresentation';
import {messages} from '@/i18n';
import {themeClasses} from '@/theme/tokens';

import type {
  ReadingBook,
  RecentBook,
  ShelfCard,
} from '../models/types';

interface HomeViewProps {
  shelves: ShelfCard[];
  currentlyReading: ReadingBook | null;
  recentlyReading: ReadingBook[];
  recentlyAdded: RecentBook[];
  onOpenShelf: (shelfId: string) => void;
  onOpenCreateShelf: () => void;
  onOpenBook: (book: RecentBook | ReadingBook) => void;
  onContinueReading: (book: ReadingBook) => void;
  onViewAllShelves: () => void;
}

export function HomeView({
  shelves,
  currentlyReading,
  recentlyReading,
  recentlyAdded,
  onOpenShelf,
  onOpenCreateShelf,
  onOpenBook,
  onContinueReading,
  onViewAllShelves,
}: HomeViewProps) {
  const shelfScrollerRef = useRef<HTMLDivElement>(null);
  const shelfControlsHideTimeoutRef = useRef<number | null>(null);
  const [canScrollShelvesLeft, setCanScrollShelvesLeft] = useState(false);
  const [canScrollShelvesRight, setCanScrollShelvesRight] = useState(false);
  const [activeShelfControl, setActiveShelfControl] = useState<'left' | 'right' | null>(null);
  const shelfResetKey = useMemo(() => shelves.map((shelf) => shelf.id).join('|'), [shelves]);
  const {
    hasMore: hasMoreShelves,
    sentinelRef: shelfSentinelRef,
    visibleItems: visibleShelves,
  } = useIncrementalVisibleItems({
    incrementCount: 20,
    initialCount: 10,
    items: shelves,
    resetKey: shelfResetKey,
    rootRef: shelfScrollerRef,
  });
  const warmImageKey = useMemo(() => [
    currentlyReading?.id ?? '',
    recentlyReading.map((book) => book.id).join('|'),
    recentlyAdded.map((book) => book.id).join('|'),
    visibleShelves.map((shelf) => `${shelf.id}:${shelf.covers.join(',')}`).join('|'),
  ].join('::'), [currentlyReading, recentlyAdded, recentlyReading, visibleShelves]);

  useEffect(() => {
    warmImageUrls(selectHomeWarmImageUrls({
      currentlyReading,
      recentlyAdded,
      recentlyReading,
      shelves: visibleShelves,
    }));
  }, [warmImageKey]);

  useEffect(() => {
    const scroller = shelfScrollerRef.current;

    if (!scroller) {
      return;
    }

    const updateScrollControls = () => {
      const maxScrollLeft = scroller.scrollWidth - scroller.clientWidth;
      setCanScrollShelvesLeft(scroller.scrollLeft > 8);
      setCanScrollShelvesRight(scroller.scrollLeft < maxScrollLeft - 8);
    };

    updateScrollControls();

    const resizeObserver = new ResizeObserver(() => {
      updateScrollControls();
    });

    resizeObserver.observe(scroller);
    scroller.addEventListener('scroll', updateScrollControls, {passive: true});
    window.addEventListener('resize', updateScrollControls);

    return () => {
      resizeObserver.disconnect();
      scroller.removeEventListener('scroll', updateScrollControls);
      window.removeEventListener('resize', updateScrollControls);
    };
  }, [visibleShelves.length]);

  useEffect(() => {
    return () => {
      if (shelfControlsHideTimeoutRef.current !== null) {
        window.clearTimeout(shelfControlsHideTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (activeShelfControl === 'left' && !canScrollShelvesLeft) {
      setActiveShelfControl(null);
      return;
    }

    if (activeShelfControl === 'right' && !canScrollShelvesRight) {
      setActiveShelfControl(null);
    }
  }, [activeShelfControl, canScrollShelvesLeft, canScrollShelvesRight]);

  useEffect(() => {
    const handleMouseMove = (event: MouseEvent) => {
      const scroller = shelfScrollerRef.current;

      if (!scroller || window.innerWidth < 768) {
        return;
      }

      const bounds = scroller.getBoundingClientRect();
      const insideEdgeReach = Math.min(120, bounds.width * 0.16);
      const outsideHorizontalReach = 96;
      const outsideVerticalReach = 80;
      const isWithinVerticalReach =
        event.clientY >= bounds.top - outsideVerticalReach && event.clientY <= bounds.bottom + outsideVerticalReach;

      if (!isWithinVerticalReach) {
        scheduleShelfControlsHide(180);
        return;
      }

      const isNearLeftEdge =
        event.clientX >= bounds.left - outsideHorizontalReach && event.clientX <= bounds.left + insideEdgeReach;
      const isNearRightEdge =
        event.clientX <= bounds.right + outsideHorizontalReach && event.clientX >= bounds.right - insideEdgeReach;

      if (isNearLeftEdge && canScrollShelvesLeft) {
        showShelfControl('left');
        return;
      }

      if (isNearRightEdge && canScrollShelvesRight) {
        showShelfControl('right');
        return;
      }

      scheduleShelfControlsHide();
    };

    const handleMouseLeaveWindow = (event: MouseEvent) => {
      if (event.relatedTarget !== null) {
        return;
      }

      scheduleShelfControlsHide(180);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseout', handleMouseLeaveWindow);

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseout', handleMouseLeaveWindow);
    };
  }, [canScrollShelvesLeft, canScrollShelvesRight]);

  const clearShelfControlsHideTimeout = () => {
    if (shelfControlsHideTimeoutRef.current !== null) {
      window.clearTimeout(shelfControlsHideTimeoutRef.current);
      shelfControlsHideTimeoutRef.current = null;
    }
  };

  const scheduleShelfControlsHide = (delay = 900) => {
    clearShelfControlsHideTimeout();
    shelfControlsHideTimeoutRef.current = window.setTimeout(() => {
      setActiveShelfControl(null);
      shelfControlsHideTimeoutRef.current = null;
    }, delay);
  };

  const showShelfControl = (direction: 'left' | 'right') => {
    if ((direction === 'left' && !canScrollShelvesLeft) || (direction === 'right' && !canScrollShelvesRight)) {
      setActiveShelfControl(null);
      return;
    }

    clearShelfControlsHideTimeout();
    setActiveShelfControl(direction);
  };

  const scrollShelves = (direction: 'left' | 'right') => {
    const scroller = shelfScrollerRef.current;

    if (!scroller) {
      return;
    }

    const firstShelfCard = scroller.querySelector<HTMLElement>('[data-shelf-card="true"]');
    const scrollAmount = Math.max(
      scroller.clientWidth * 0.82,
      firstShelfCard ? firstShelfCard.offsetWidth * 2.5 : 0,
    );

    scroller.scrollBy({
      left: direction === 'left' ? -scrollAmount : scrollAmount,
      behavior: 'smooth',
    });
  };

  return (
    <motion.div
      animate={{opacity: 1, y: 0}}
      className="space-y-20"
      exit={{opacity: 0, y: -15}}
      initial={{opacity: 0, y: 15}}
      transition={{duration: 0.3, ease: 'easeOut'}}
    >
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

        {shelves.length > 0 ? (
          <div className="relative">
            {canScrollShelvesLeft ? (
              <button
                aria-label={messages.home.scrollShelvesLeft}
                className={`absolute left-0 top-[38%] z-20 hidden h-10 w-10 -translate-x-[150%] -translate-y-1/2 items-center justify-center rounded-full shadow-sm transition-opacity duration-200 md:inline-flex ${themeClasses.panel} ${activeShelfControl === 'left' ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
                onBlur={() => scheduleShelfControlsHide(180)}
                onClick={() => scrollShelves('left')}
                onFocus={() => showShelfControl('left')}
                onMouseEnter={() => showShelfControl('left')}
                onMouseLeave={() => scheduleShelfControlsHide(180)}
                type="button"
              >
                <ChevronLeft className="h-4 w-4 text-fg-primary" />
              </button>
            ) : null}

            {canScrollShelvesRight ? (
              <button
                aria-label={messages.home.scrollShelvesRight}
                className={`absolute right-0 top-[38%] z-20 hidden h-10 w-10 translate-x-[150%] -translate-y-1/2 items-center justify-center rounded-full shadow-sm transition-opacity duration-200 md:inline-flex ${themeClasses.panel} ${activeShelfControl === 'right' ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
                onBlur={() => scheduleShelfControlsHide(180)}
                onClick={() => scrollShelves('right')}
                onFocus={() => showShelfControl('right')}
                onMouseEnter={() => showShelfControl('right')}
                onMouseLeave={() => scheduleShelfControlsHide(180)}
                type="button"
              >
                <ChevronRight className="h-4 w-4 text-fg-primary" />
              </button>
            ) : null}

            <div
              ref={shelfScrollerRef}
              className="flex snap-x snap-mandatory gap-6 overflow-x-auto pb-4 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
            >
              {visibleShelves.map((shelf) => (
                <motion.button
                  data-shelf-card="true"
                  key={shelf.id}
                  className="group flex w-32 shrink-0 snap-start flex-col gap-3 text-left md:w-40 lg:w-48"
                  onClick={() => onOpenShelf(shelf.id)}
                  title={shelf.name}
                  transition={{duration: 0.2}}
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
              {hasMoreShelves ? (
                <div
                  ref={shelfSentinelRef}
                  aria-hidden="true"
                  className="h-1 w-1 shrink-0"
                />
              ) : null}
            </div>
          </div>
        ) : (
          <EmptyActionCard
            actionLabel={messages.home.createFirstShelf}
            icon={Library}
            onAction={onOpenCreateShelf}
            title={messages.home.emptyShelvesTitle}
          />
        )}
      </section>

      {(recentlyReading.length > 0 || currentlyReading) ? (
        <section>
          <h2 className="mb-6 text-sm font-bold text-fg-primary">{messages.home.currentlyReading}</h2>

          <HorizontalScroller
            ariaLabelPrefix={messages.home.currentlyReading}
            itemSelector="[data-reading-card='true']"
            scrollMode="item"
          >
            {(recentlyReading.length > 0 ? recentlyReading : [currentlyReading].filter(isReadingBook)).map((book) => (
              <div
                data-reading-card="true"
                key={book.id}
                className="w-full shrink-0 snap-start"
              >
                <ReadingProgressCard
                  book={book}
                  onContinueReading={onContinueReading}
                  onOpenBook={onOpenBook}
                />
              </div>
            ))}
          </HorizontalScroller>
        </section>
      ) : null}

      <section>
        <h2 className="mb-6 text-sm font-bold text-fg-primary">{messages.home.recentlyAdded}</h2>
        <div className="flex flex-col">
          {recentlyAdded.map((book) => (
            <button
              key={book.id}
              className="group -mx-4 flex cursor-pointer items-center gap-4 rounded-xl border-b border-border-subtle px-4 py-4 text-left transition-colors hover:bg-surface-muted"
              onClick={() => onOpenBook(book)}
              type="button"
            >
              <CoverImage
                cover={selectBookListCover(book)}
                imageClassName="aspect-[2/3] w-12 rounded border border-border-subtle object-cover shadow-sm"
                title={book.title}
              />
              <div className="min-w-0 flex-1">
                <h4
                  className="line-clamp-2 break-words font-semibold leading-snug text-fg-primary transition-colors group-hover:text-accent"
                  title={book.title}
                >
                  {book.title}
                </h4>
                <p className={`line-clamp-1 break-words text-sm font-medium ${themeClasses.textSecondary}`}>{book.author}</p>
              </div>
              <span
                className={`shrink-0 rounded-md px-2.5 py-1 text-xs font-semibold ${themeClasses.panelMuted} ${themeClasses.textTertiary}`}
              >
                {book.added}
              </span>
            </button>
          ))}
        </div>
      </section>
    </motion.div>
  );
}

function ReadingProgressCard({
  book,
  onContinueReading,
  onOpenBook,
}: {
  book: ReadingBook;
  onContinueReading: (book: ReadingBook) => void;
  onOpenBook: (book: ReadingBook) => void;
}) {
  return (
    <div
      className={`reading-progress-card group flex w-full cursor-pointer flex-col items-start justify-between gap-6 rounded-2xl p-6 text-left transition-shadow hover:shadow-md md:flex-row md:items-center md:gap-8 md:p-8 ${themeClasses.panel}`}
      onClick={() => onOpenBook(book)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          onOpenBook(book);
        }
      }}
      role="button"
      tabIndex={0}
    >
      <div className="flex w-full max-w-2xl items-center gap-5 md:gap-6">
        <div className="relative w-20 shrink-0 sm:w-24 md:w-28">
          <div className="cover-hover-content relative">
            <CoverImage
              cover={selectBookListCover(book)}
              imageClassName="aspect-[2/3] w-full rounded-lg border border-border-subtle object-cover shadow-sm"
              loading="eager"
              title={book.title}
            />
            {book.isCompleted ? (
              <BookCompletionBadge className="pointer-events-none absolute left-2 top-2 z-10" />
            ) : null}
          </div>
        </div>

        <div className="min-w-0 flex-1 space-y-4">
          <div>
            <h3
              className="mb-1 line-clamp-3 break-words text-xl font-bold leading-tight text-fg-primary transition-colors group-hover:text-accent sm:text-2xl md:text-3xl"
              title={book.title}
            >
              {book.title}
            </h3>
            <p className={`line-clamp-1 break-words text-sm font-medium ${themeClasses.textSecondary}`}>
              {book.author}
            </p>
          </div>

          <div className="space-y-2.5 pt-2">
            <div className={`grid grid-cols-[minmax(0,1fr)_auto] gap-3 text-xs font-semibold ${themeClasses.textSecondary}`}>
              <span className="line-clamp-2 break-words">{book.chapter}</span>
              <span className="shrink-0 text-accent">{book.progress}%</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
              <div
                className="h-full rounded-full bg-accent"
                style={{width: `${book.progress}%`}}
              />
            </div>
            <p className={`pt-1 text-[11px] font-medium ${themeClasses.textTertiary}`}>
              {messages.home.lastRead} {book.lastRead}
            </p>
          </div>
        </div>
      </div>

      <button
        className={`w-full rounded-full px-8 py-3.5 text-center text-sm font-semibold md:w-auto ${themeClasses.primaryButton}`}
        onClick={(event) => {
          event.stopPropagation();
          onContinueReading(book);
        }}
        type="button"
      >
        {messages.home.continueReading}
      </button>
    </div>
  );
}

function isReadingBook(book: ReadingBook | null): book is ReadingBook {
  return book !== null;
}

function selectHomeWarmImageUrls({
  currentlyReading,
  recentlyAdded,
  recentlyReading,
  shelves,
}: {
  currentlyReading: ReadingBook | null;
  recentlyAdded: RecentBook[];
  recentlyReading: ReadingBook[];
  shelves: ShelfCard[];
}) {
  const urls = [
    ...shelves.slice(0, 10).flatMap((shelf) => shelf.covers),
    ...(currentlyReading ? [selectBookListCover(currentlyReading)] : []),
    ...recentlyReading.slice(0, 6).map(selectBookListCover),
    ...recentlyAdded.slice(0, 8).map(selectBookListCover),
  ];

  return urls.filter(Boolean);
}
