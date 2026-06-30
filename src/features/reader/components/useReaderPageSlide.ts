import {useEffect, useRef, useState} from 'react';

import {
  getReaderPageFlowSign,
  type ReaderPageFlow,
} from '@/features/reader/models/readerPageFlow';

export type ReaderPageDirection = -1 | 1;

export type ReaderPageSlideState = {
  basePage: number;
  direction: ReaderPageDirection;
  id: number;
  offsetPx: number;
  phase: 'dragging' | 'settling';
  settlePage: number;
  targetPage: number;
};

interface UseReaderPageSlideInput {
  commitPage: (pageIndex: number) => boolean;
  flow: ReaderPageFlow;
}

export const readerPageSlideDurationMs = 360;

export function useReaderPageSlide({
  commitPage,
  flow,
}: UseReaderPageSlideInput) {
  const [slideState, setSlideState] = useState<ReaderPageSlideState | null>(null);
  const commitPageRef = useRef(commitPage);
  const flowRef = useRef(flow);
  const slideIdRef = useRef(0);
  const slideStateRef = useRef<ReaderPageSlideState | null>(null);
  const settleTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    commitPageRef.current = commitPage;
  }, [commitPage]);

  useEffect(() => {
    flowRef.current = flow;
  }, [flow]);

  useEffect(() => () => {
    clearSettleTimeout();
  }, []);

  function turnToPage(pageIndex: number, currentPage: number, direction: ReaderPageDirection) {
    if (pageIndex === currentPage) {
      updateSlideState(null);
      return;
    }

    clearSettleTimeout();
    const slide = createSlide({
      basePage: currentPage,
      direction,
      offsetPx: getReaderPageSlideSettleOffset(flowRef.current, direction),
      phase: 'settling',
      settlePage: pageIndex,
      targetPage: pageIndex,
    });
    updateSlideState(slide);
    scheduleSlideSettle(slide);
  }

  function settleSlide(slide: ReaderPageSlideState, shouldCommit: boolean) {
    clearSettleTimeout();
    const settlingSlide = {
      ...slide,
      offsetPx: shouldCommit
        ? getReaderPageSlideSettleOffset(flowRef.current, slide.direction)
        : 0,
      phase: 'settling',
      settlePage: shouldCommit ? slide.targetPage : slide.basePage,
    } satisfies ReaderPageSlideState;
    updateSlideState(settlingSlide);
    scheduleSlideSettle(settlingSlide);
  }

  function createDraggingSlide(
    basePage: number,
    targetPage: number,
    direction: ReaderPageDirection,
    offsetPx: number,
  ): ReaderPageSlideState {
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

  function updateSlideState(slide: ReaderPageSlideState | null) {
    slideStateRef.current = slide;
    setSlideState(slide);
  }

  function clearSettleTimeout() {
    if (settleTimeoutRef.current !== null) {
      window.clearTimeout(settleTimeoutRef.current);
      settleTimeoutRef.current = null;
    }
  }

  function createSlide(slide: Omit<ReaderPageSlideState, 'id'>): ReaderPageSlideState {
    slideIdRef.current += 1;
    return {
      ...slide,
      id: slideIdRef.current,
    };
  }

  function scheduleSlideSettle(slide: ReaderPageSlideState) {
    settleTimeoutRef.current = window.setTimeout(() => {
      if (slideStateRef.current?.id !== slide.id) {
        return;
      }

      commitPageRef.current(slide.settlePage);
      updateSlideState(null);
      settleTimeoutRef.current = null;
    }, readerPageSlideDurationMs);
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

export function getReaderPageSlideSettleOffset(flow: ReaderPageFlow, direction: ReaderPageDirection) {
  return direction * getReaderPageFlowSign(flow) * window.innerWidth;
}

export function getReaderPageSurfaceOffset(flow: ReaderPageFlow, direction: ReaderPageDirection) {
  return getReaderPageFlowSign(flow) * direction === 1 ? '-100%' : '100%';
}
