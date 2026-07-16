import {useCallback, useEffect, useMemo, useRef, useState} from 'react';

import type {ShelfCard} from '@/features/library/models/types';

import {useIncrementalVisibleItems} from './useIncrementalVisibleItems';

export function useHomeShelfScroller(shelves: ShelfCard[]) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const controlsHideTimeoutRef = useRef<number | null>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const [activeControl, setActiveControl] = useState<'left' | 'right' | null>(null);
  const resetKey = useMemo(() => shelves.map((shelf) => shelf.id).join('|'), [shelves]);
  const {
    hasMore,
    sentinelRef,
    visibleItems,
  } = useIncrementalVisibleItems({
    incrementCount: 20,
    initialCount: 10,
    items: shelves,
    resetKey,
    rootRef: scrollerRef,
    stateKey: 'home:shelves',
  });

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

  const scroll = useCallback((direction: 'left' | 'right') => {
    const scroller = scrollerRef.current;

    if (!scroller) {
      return;
    }

    const firstShelfCard = scroller.querySelector<HTMLElement>('[data-shelf-card="true"]');
    const scrollAmount = Math.max(
      scroller.clientWidth * 0.82,
      firstShelfCard ? firstShelfCard.offsetWidth * 2.5 : 0,
    );

    scroller.scrollBy({
      behavior: 'smooth',
      left: direction === 'left' ? -scrollAmount : scrollAmount,
    });
  }, []);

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
    const resizeObserver = new ResizeObserver(updateScrollControls);

    updateScrollControls();
    resizeObserver.observe(scroller);
    scroller.addEventListener('scroll', updateScrollControls, {passive: true});
    window.addEventListener('resize', updateScrollControls);

    return () => {
      resizeObserver.disconnect();
      scroller.removeEventListener('scroll', updateScrollControls);
      window.removeEventListener('resize', updateScrollControls);
    };
  }, [visibleItems.length]);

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
      const isWithinVerticalReach =
        event.clientY >= bounds.top - 80 && event.clientY <= bounds.bottom + 80;

      if (!isWithinVerticalReach) {
        scheduleControlsHide(180);
        return;
      }

      const isNearLeftEdge =
        event.clientX >= bounds.left - 96 && event.clientX <= bounds.left + insideEdgeReach;
      const isNearRightEdge =
        event.clientX <= bounds.right + 96 && event.clientX >= bounds.right - insideEdgeReach;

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
      if (event.relatedTarget === null) {
        scheduleControlsHide(180);
      }
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseout', handleMouseLeaveWindow);

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseout', handleMouseLeaveWindow);
    };
  }, [canScrollLeft, canScrollRight, scheduleControlsHide, showControl]);

  return {
    activeControl,
    canScrollLeft,
    canScrollRight,
    hasMore,
    scheduleControlsHide,
    scroll,
    scrollerRef,
    sentinelRef,
    showControl,
    visibleShelves: visibleItems,
  };
}
