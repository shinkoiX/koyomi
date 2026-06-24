import {useEffect, useRef, useState} from 'react';

export type ReaderVerticalPageDirection = -1 | 1;

export type ReaderVerticalPageSlideState = {
  basePage: number;
  direction: ReaderVerticalPageDirection;
  id: number;
  offsetPx: number;
  phase: 'dragging' | 'settling';
  settlePage: number;
  targetPage: number;
};

interface UseReaderVerticalPageSlideInput {
  commitPage: (pageIndex: number) => boolean;
}

export function useReaderVerticalPageSlide({
  commitPage,
}: UseReaderVerticalPageSlideInput) {
  const [slideState, setSlideState] = useState<ReaderVerticalPageSlideState | null>(null);
  const commitPageRef = useRef(commitPage);
  const slideIdRef = useRef(0);
  const slideStateRef = useRef<ReaderVerticalPageSlideState | null>(null);
  const settleTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    commitPageRef.current = commitPage;
  }, [commitPage]);

  useEffect(() => () => {
    clearSettleTimeout();
  }, []);

  function turnToPage(pageIndex: number, currentPage: number, direction: ReaderVerticalPageDirection) {
    if (pageIndex === currentPage) {
      updateSlideState(null);
      return;
    }

    clearSettleTimeout();
    const slide = createSlide({
      basePage: currentPage,
      direction,
      offsetPx: getVerticalPageSlideSettleOffset(direction),
      phase: 'settling',
      settlePage: pageIndex,
      targetPage: pageIndex,
    });
    updateSlideState(slide);
    scheduleSlideSettle(slide);
  }

  function settleSlide(slide: ReaderVerticalPageSlideState, shouldCommit: boolean) {
    clearSettleTimeout();
    const settlingSlide = {
      ...slide,
      offsetPx: shouldCommit
        ? getVerticalPageSlideSettleOffset(slide.direction)
        : 0,
      phase: 'settling',
      settlePage: shouldCommit ? slide.targetPage : slide.basePage,
    } satisfies ReaderVerticalPageSlideState;
    updateSlideState(settlingSlide);
    scheduleSlideSettle(settlingSlide);
  }

  function createDraggingSlide(
    basePage: number,
    targetPage: number,
    direction: ReaderVerticalPageDirection,
    offsetPx: number,
  ): ReaderVerticalPageSlideState {
    const activeSlide = slideStateRef.current;

    if (
      activeSlide?.phase === 'dragging' &&
      activeSlide.basePage === basePage &&
      activeSlide.targetPage === targetPage
    ) {
      return {
        ...activeSlide,
        direction,
        offsetPx,
      };
    }

    return createSlide({
      basePage,
      direction,
      offsetPx,
      phase: 'dragging',
      settlePage: basePage,
      targetPage,
    });
  }

  function updateSlideState(slide: ReaderVerticalPageSlideState | null) {
    slideStateRef.current = slide;
    setSlideState(slide);
  }

  function clearSettleTimeout() {
    if (settleTimeoutRef.current !== null) {
      window.clearTimeout(settleTimeoutRef.current);
      settleTimeoutRef.current = null;
    }
  }

  function createSlide(slide: Omit<ReaderVerticalPageSlideState, 'id'>): ReaderVerticalPageSlideState {
    slideIdRef.current += 1;
    return {
      ...slide,
      id: slideIdRef.current,
    };
  }

  function scheduleSlideSettle(slide: ReaderVerticalPageSlideState) {
    settleTimeoutRef.current = window.setTimeout(() => {
      if (slideStateRef.current?.id !== slide.id) {
        return;
      }

      commitPageRef.current(slide.settlePage);
      updateSlideState(null);
      settleTimeoutRef.current = null;
    }, 220);
  }

  return {
    clearSettleTimeout,
    createDraggingSlide,
    settleSlide,
    slideState,
    slideStateRef,
    turnToPage,
    updateSlideState,
  };
}

function getVerticalPageSlideSettleOffset(direction: ReaderVerticalPageDirection) {
  return direction * window.innerWidth;
}
