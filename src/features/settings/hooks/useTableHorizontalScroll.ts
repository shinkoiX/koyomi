import {useCallback, useEffect, useRef, useState} from 'react';
import type {MouseEvent, PointerEvent, RefObject} from 'react';

const dragThresholdPx = 6;
const wheelLineHeightPx = 32;
const interactiveSelector = 'button, input, a, select, textarea, label';

export interface TableHorizontalScrollState {
  canScrollLeft: boolean;
  canScrollRight: boolean;
  hasHorizontalOverflow: boolean;
  headerRef: RefObject<HTMLTableSectionElement | null>;
  isDragging: boolean;
  onClickCapture: (event: MouseEvent<HTMLDivElement>) => void;
  onPointerDown: (event: PointerEvent<HTMLDivElement>) => void;
  scrollByStep: (direction: -1 | 1) => void;
  scrollContainerRef: RefObject<HTMLDivElement | null>;
  tableRef: RefObject<HTMLTableElement | null>;
}

export function useTableHorizontalScroll(layoutKey: string): TableHorizontalScrollState {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const tableRef = useRef<HTMLTableElement | null>(null);
  const headerRef = useRef<HTMLTableSectionElement | null>(null);
  const suppressNextClickRef = useRef(false);
  const activeDragCleanupRef = useRef<(() => void) | null>(null);
  const [scrollState, setScrollState] = useState({
    canScrollLeft: false,
    canScrollRight: false,
    hasHorizontalOverflow: false,
  });
  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => () => {
    activeDragCleanupRef.current?.();
  }, []);

  const syncScrollState = useCallback(() => {
    const container = scrollContainerRef.current;
    if (!container) {
      setScrollState({canScrollLeft: false, canScrollRight: false, hasHorizontalOverflow: false});
      return;
    }

    const maxScrollLeft = Math.max(0, container.scrollWidth - container.clientWidth);
    const hasHorizontalOverflow = maxScrollLeft > 1;
    const canScrollLeft = hasHorizontalOverflow && container.scrollLeft > 1;
    const canScrollRight = hasHorizontalOverflow && container.scrollLeft < maxScrollLeft - 1;

    setScrollState((current) => {
      if (
        current.hasHorizontalOverflow === hasHorizontalOverflow
        && current.canScrollLeft === canScrollLeft
        && current.canScrollRight === canScrollRight
      ) {
        return current;
      }

      return {canScrollLeft, canScrollRight, hasHorizontalOverflow};
    });
  }, []);

  useEffect(() => {
    const container = scrollContainerRef.current;
    const table = tableRef.current;
    if (!container) {
      return;
    }

    syncScrollState();
    container.addEventListener('scroll', syncScrollState, {passive: true});

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(syncScrollState);
      resizeObserver.observe(container);
      if (table) {
        resizeObserver.observe(table);
      }
    }

    window.addEventListener('resize', syncScrollState);

    return () => {
      container.removeEventListener('scroll', syncScrollState);
      window.removeEventListener('resize', syncScrollState);
      resizeObserver?.disconnect();
    };
  }, [layoutKey, syncScrollState]);

  useEffect(() => {
    const header = headerRef.current;
    const container = scrollContainerRef.current;
    if (!header || !container) {
      return;
    }

    function handleHeaderWheel(event: WheelEvent) {
      const activeContainer = scrollContainerRef.current;
      if (!activeContainer || activeContainer.scrollWidth <= activeContainer.clientWidth + 1) {
        return;
      }

      if (Math.abs(event.deltaY) <= Math.abs(event.deltaX) || event.deltaY === 0) {
        return;
      }

      event.preventDefault();
      const deltaMultiplier =
        event.deltaMode === 1
          ? wheelLineHeightPx
          : event.deltaMode === 2
            ? activeContainer.clientWidth
            : 1;
      activeContainer.scrollLeft += event.deltaY * deltaMultiplier;
    }

    header.addEventListener('wheel', handleHeaderWheel, {passive: false});
    return () => header.removeEventListener('wheel', handleHeaderWheel);
  }, [layoutKey]);

  const scrollByStep = useCallback((direction: -1 | 1) => {
    const container = scrollContainerRef.current;
    if (!container) {
      return;
    }

    const step = Math.max(260, Math.round(container.clientWidth * 0.45));
    container.scrollBy({behavior: 'smooth', left: direction * step});
  }, []);

  const onPointerDown = useCallback((event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== 'mouse' || (event.button !== 0 && event.button !== 1)) {
      return;
    }

    const container = scrollContainerRef.current;
    if (!container || container.scrollWidth <= container.clientWidth + 1) {
      return;
    }

    const target = event.target as HTMLElement | null;
    if (target?.closest(interactiveSelector)) {
      return;
    }

    const startX = event.clientX;
    const startScrollLeft = container.scrollLeft;
    let didDrag = false;

    if (event.button === 1) {
      event.preventDefault();
    }

    function handlePointerMove(moveEvent: globalThis.PointerEvent) {
      const deltaX = moveEvent.clientX - startX;
      if (!didDrag && Math.abs(deltaX) < dragThresholdPx) {
        return;
      }

      if (!didDrag) {
        didDrag = true;
        setIsDragging(true);
      }

      moveEvent.preventDefault();
      container!.scrollLeft = startScrollLeft - deltaX;
    }

    function cleanupListeners() {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', finishDrag);
      window.removeEventListener('pointercancel', finishDrag);
      activeDragCleanupRef.current = null;
    }

    function finishDrag() {
      cleanupListeners();

      if (didDrag) {
        setIsDragging(false);
        suppressNextClickRef.current = true;
        window.setTimeout(() => {
          suppressNextClickRef.current = false;
        }, 0);
      }
    }

    activeDragCleanupRef.current?.();
    activeDragCleanupRef.current = cleanupListeners;
    window.addEventListener('pointermove', handlePointerMove, {passive: false});
    window.addEventListener('pointerup', finishDrag);
    window.addEventListener('pointercancel', finishDrag);
  }, []);

  const onClickCapture = useCallback((event: MouseEvent<HTMLDivElement>) => {
    if (!suppressNextClickRef.current) {
      return;
    }

    suppressNextClickRef.current = false;
    event.preventDefault();
    event.stopPropagation();
  }, []);

  return {
    ...scrollState,
    headerRef,
    isDragging,
    onClickCapture,
    onPointerDown,
    scrollByStep,
    scrollContainerRef,
    tableRef,
  };
}
