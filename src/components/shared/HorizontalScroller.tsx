import {useCallback, useEffect, useRef, useState, type ReactNode} from 'react';

import {ChevronLeft, ChevronRight} from 'lucide-react';

import {themeClasses} from '@/theme/tokens';

interface HorizontalScrollerProps {
  ariaLabelPrefix: string;
  children: ReactNode;
  itemSelector: string;
  scrollMode?: 'item' | 'page';
  scrollItemCount?: number;
}

export function HorizontalScroller({
  ariaLabelPrefix,
  children,
  itemSelector,
  scrollMode = 'page',
  scrollItemCount = 1,
}: HorizontalScrollerProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const controlsHideTimeoutRef = useRef<number | null>(null);
  const [activeControl, setActiveControl] = useState<'left' | 'right' | null>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const clearControlsHideTimeout = useCallback(() => {
    if (controlsHideTimeoutRef.current !== null) {
      window.clearTimeout(controlsHideTimeoutRef.current);
      controlsHideTimeoutRef.current = null;
    }
  }, []);

  const scheduleControlsHide = useCallback((delay = 900) => {
    clearControlsHideTimeout();
    controlsHideTimeoutRef.current = window.setTimeout(() => {
      setActiveControl(null);
      controlsHideTimeoutRef.current = null;
    }, delay);
  }, [clearControlsHideTimeout]);

  const showControl = useCallback((direction: 'left' | 'right') => {
    if ((direction === 'left' && !canScrollLeft) || (direction === 'right' && !canScrollRight)) {
      setActiveControl(null);
      return;
    }

    clearControlsHideTimeout();
    setActiveControl(direction);
  }, [canScrollLeft, canScrollRight, clearControlsHideTimeout]);

  useEffect(() => {
    const scroller = scrollerRef.current;

    if (!scroller) {
      return;
    }

    const updateScrollControls = () => {
      const maxScrollLeft = scroller.scrollWidth - scroller.clientWidth;
      setCanScrollLeft(scroller.scrollLeft > 8);
      setCanScrollRight(scroller.scrollLeft < maxScrollLeft - 8);
    };

    updateScrollControls();

    const resizeObserver = new ResizeObserver(updateScrollControls);

    resizeObserver.observe(scroller);
    scroller.addEventListener('scroll', updateScrollControls, {passive: true});
    window.addEventListener('resize', updateScrollControls);

    return () => {
      resizeObserver.disconnect();
      scroller.removeEventListener('scroll', updateScrollControls);
      window.removeEventListener('resize', updateScrollControls);
    };
  }, [children]);

  useEffect(() => () => clearControlsHideTimeout(), [clearControlsHideTimeout]);

  useEffect(() => {
    if (activeControl === 'left' && !canScrollLeft) {
      setActiveControl(null);
      return;
    }

    if (activeControl === 'right' && !canScrollRight) {
      setActiveControl(null);
    }
  }, [activeControl, canScrollLeft, canScrollRight]);

  useEffect(() => {
    const handleMouseMove = (event: MouseEvent) => {
      const scroller = scrollerRef.current;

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
        scheduleControlsHide(180);
        return;
      }

      const isNearLeftEdge =
        event.clientX >= bounds.left - outsideHorizontalReach && event.clientX <= bounds.left + insideEdgeReach;
      const isNearRightEdge =
        event.clientX <= bounds.right + outsideHorizontalReach && event.clientX >= bounds.right - insideEdgeReach;

      if (isNearLeftEdge && canScrollLeft) {
        showControl('left');
        return;
      }

      if (isNearRightEdge && canScrollRight) {
        showControl('right');
        return;
      }

      scheduleControlsHide();
    };

    const handleMouseLeaveWindow = (event: MouseEvent) => {
      if (event.relatedTarget !== null) {
        return;
      }

      scheduleControlsHide(180);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseout', handleMouseLeaveWindow);

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseout', handleMouseLeaveWindow);
    };
  }, [canScrollLeft, canScrollRight, scheduleControlsHide, showControl]);

  const scrollItems = (direction: 'left' | 'right') => {
    const scroller = scrollerRef.current;

    if (!scroller) {
      return;
    }

    const firstItem = scroller.querySelector<HTMLElement>(itemSelector);
    const itemGap = getScrollerColumnGap(scroller);
    const singleItemDistance = firstItem ? firstItem.offsetWidth + itemGap : scroller.clientWidth * 0.82;
    const visibleItemCount = Math.max(1, Math.floor((scroller.clientWidth + itemGap) / singleItemDistance));
    const pageItemCount = Math.max(1, visibleItemCount - 1);
    const scrollAmount = scrollMode === 'page'
      ? singleItemDistance * pageItemCount
      : singleItemDistance * Math.max(1, scrollItemCount);

    scroller.scrollBy({
      behavior: 'smooth',
      left: direction === 'left' ? -scrollAmount : scrollAmount,
    });
  };

  return (
    <div className="relative">
      {canScrollLeft ? (
        <button
          aria-label={`${ariaLabelPrefix} left`}
          className={`absolute left-0 top-[38%] z-20 hidden h-10 w-10 -translate-x-[150%] -translate-y-1/2 items-center justify-center rounded-full shadow-sm transition-opacity duration-200 md:inline-flex ${themeClasses.panel} ${activeControl === 'left' ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
          onBlur={() => scheduleControlsHide(180)}
          onClick={() => scrollItems('left')}
          onFocus={() => showControl('left')}
          onMouseEnter={() => showControl('left')}
          onMouseLeave={() => scheduleControlsHide(180)}
          type="button"
        >
          <ChevronLeft className="h-4 w-4 text-fg-primary" />
        </button>
      ) : null}

      {canScrollRight ? (
        <button
          aria-label={`${ariaLabelPrefix} right`}
          className={`absolute right-0 top-[38%] z-20 hidden h-10 w-10 translate-x-[150%] -translate-y-1/2 items-center justify-center rounded-full shadow-sm transition-opacity duration-200 md:inline-flex ${themeClasses.panel} ${activeControl === 'right' ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
          onBlur={() => scheduleControlsHide(180)}
          onClick={() => scrollItems('right')}
          onFocus={() => showControl('right')}
          onMouseEnter={() => showControl('right')}
          onMouseLeave={() => scheduleControlsHide(180)}
          type="button"
        >
          <ChevronRight className="h-4 w-4 text-fg-primary" />
        </button>
      ) : null}

      <div
        ref={scrollerRef}
        className="flex snap-x snap-mandatory gap-6 overflow-x-auto pb-4 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
      >
        {children}
      </div>
    </div>
  );
}

function getScrollerColumnGap(scroller: HTMLElement) {
  const gap = Number.parseFloat(window.getComputedStyle(scroller).columnGap);

  return Number.isFinite(gap) ? gap : 0;
}
