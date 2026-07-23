import {useRef, type MouseEvent, type PointerEvent, type WheelEvent} from 'react';

import type {ReaderPageFlow} from '@/features/reader/models/readerPageFlow';
import {hasAnyActiveReaderTextSelection} from '@/features/reader/models/textSelection';
import {
  clampReaderPageOffset,
  releaseReaderPagePointer,
} from './readerPageDom';
import {
  getReaderPageDirectionFromDelta,
  getReaderPageDirectionFromPointerZone,
} from './readerPageTurnFlow';
import {
  getReaderPageTurnPointerZone,
  isReaderPageTurnControlTarget,
} from './readerPageTurnPointer';
import type {ReaderPageSlideState} from './useReaderPageSlide';
import {
  readerTouchTapMovementLimitPx,
  useReaderTouchClickGuard,
} from './useReaderTouchClickGuard';

const readerTouchLongPressDurationMs = 450;

interface UseReaderPageTurnInteractionInput {
  clearSettleTimeout: () => void;
  commitPage: (pageIndex: number) => boolean;
  createDraggingSlide: (
    basePage: number,
    targetPage: number,
    direction: -1 | 1,
    offsetPx: number,
  ) => ReaderPageSlideState;
  currentPage: number;
  ensurePages: (minimumPageCount: number) => boolean;
  flow: ReaderPageFlow;
  goToNextPage: () => void;
  goToPreviousPage: () => void;
  isChapterTurnActive: () => boolean;
  isPagePending: boolean;
  onReaderActivity: () => void;
  onShowReaderUI: () => void;
  pages: string[];
  settleSlide: (slide: ReaderPageSlideState, shouldCommit: boolean) => void;
  slideStateRef: {current: ReaderPageSlideState | null};
  updateSlideState: (slide: ReaderPageSlideState | null) => void;
}

export function useReaderPageTurnInteraction({
  clearSettleTimeout,
  commitPage,
  createDraggingSlide,
  currentPage,
  ensurePages,
  flow,
  goToNextPage,
  goToPreviousPage,
  isChapterTurnActive,
  isPagePending,
  onReaderActivity,
  onShowReaderUI,
  pages,
  settleSlide,
  slideStateRef,
  updateSlideState,
}: UseReaderPageTurnInteractionInput) {
  const pointerRef = useRef<{
    basePage: number;
    id: number;
    moved: boolean;
    startedAt: number;
    x: number;
    y: number;
  } | null>(null);
  const {ignoreTouchClick, shouldIgnoreTouchClick} = useReaderTouchClickGuard();

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== 'mouse') {
      onReaderActivity();
    }

    if (event.pointerType === 'mouse' || isPagePending || isChapterTurnActive()) {
      return;
    }

    const targetElement = event.target instanceof Element ? event.target : null;

    if (isReaderPageTurnControlTarget(targetElement)) {
      return;
    }

    const activeSlide = slideStateRef.current;
    const basePage = activeSlide?.phase === 'settling' ? activeSlide.settlePage : currentPage;

    if (activeSlide?.phase === 'settling') {
      clearSettleTimeout();
      commitPage(activeSlide.settlePage);
      updateSlideState(null);
    }

    pointerRef.current = {
      basePage,
      id: event.pointerId,
      moved: false,
      startedAt: window.performance.now(),
      x: event.clientX,
      y: event.clientY,
    };
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const pointer = pointerRef.current;

    if (!pointer || pointer.id !== event.pointerId) {
      return;
    }

    if (hasAnyActiveReaderTextSelection(event.currentTarget)) {
      updateSlideState(null);
      return;
    }

    onReaderActivity();

    const deltaX = event.clientX - pointer.x;
    const deltaY = event.clientY - pointer.y;
    const absX = Math.abs(deltaX);
    const absY = Math.abs(deltaY);

    if (Math.hypot(deltaX, deltaY) > 10) {
      pointer.moved = true;
    }

    if (absX < 8 || absX < absY * 1.2) {
      return;
    }

    const direction = getReaderPageDirectionFromDelta(flow, deltaX);
    const targetPage = pointer.basePage + direction;

    if (targetPage < 0 || (targetPage >= pages.length && !ensurePages(targetPage + 1))) {
      updateSlideState(null);
      return;
    }

    event.currentTarget.setPointerCapture(event.pointerId);
    event.preventDefault();
    updateSlideState(createDraggingSlide(pointer.basePage, targetPage, direction, clampReaderPageOffset(deltaX)));
  };

  const handlePointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const pointer = pointerRef.current;
    pointerRef.current = null;

    if (event.pointerType !== 'mouse') {
      onReaderActivity();
    }

    if (!pointer || pointer.id !== event.pointerId) {
      releaseReaderPagePointer(event);
      return;
    }

    releaseReaderPagePointer(event);

    if (hasAnyActiveReaderTextSelection(event.currentTarget)) {
      updateSlideState(null);
      return;
    }

    const deltaX = event.clientX - pointer.x;
    const deltaY = event.clientY - pointer.y;
    const movement = Math.hypot(deltaX, deltaY);
    const pressDuration = window.performance.now() - pointer.startedAt;
    const activeSlide = slideStateRef.current;

    if (activeSlide?.phase === 'dragging') {
      event.stopPropagation();
      event.preventDefault();
      ignoreTouchClick(event);

      const commitThreshold = Math.min(Math.max(window.innerWidth * 0.14, 36), 80);
      const passedDragThreshold = Math.abs(deltaX) >= commitThreshold;
      const passedSwipeThreshold = Math.abs(deltaX) >= 50 && Math.abs(deltaX) >= Math.abs(deltaY) * 1.25;

      settleSlide(activeSlide, passedDragThreshold || passedSwipeThreshold);
      return;
    }

    const passedSwipeThreshold = Math.abs(deltaX) >= 50 && Math.abs(deltaX) >= Math.abs(deltaY) * 1.25;

    if (passedSwipeThreshold) {
      ignoreTouchClick(event);
      event.stopPropagation();
      event.preventDefault();
      getReaderPageDirectionFromDelta(flow, deltaX) === 1 ? goToNextPage() : goToPreviousPage();
      return;
    }

    if (
      event.pointerType !== 'mouse'
      && movement <= readerTouchTapMovementLimitPx
      && pressDuration >= readerTouchLongPressDurationMs
    ) {
      ignoreTouchClick(event);
      return;
    }

    if (event.pointerType !== 'mouse' && movement <= readerTouchTapMovementLimitPx) {
      ignoreTouchClick(event);
      event.stopPropagation();
      event.preventDefault();
      handleReaderPageTap(event.clientX);
      return;
    }

    if (event.pointerType !== 'mouse' && pointer.moved) {
      ignoreTouchClick(event);
      event.stopPropagation();
      event.preventDefault();
    }
  };

  const handlePointerCancel = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== 'mouse') {
      onReaderActivity();
    }

    releaseReaderPagePointer(event);
    pointerRef.current = null;

    if (slideStateRef.current) {
      settleSlide(slideStateRef.current, false);
    }
  };

  const handleClick = (event: MouseEvent<HTMLDivElement>) => {
    if (shouldIgnoreTouchClick(event)) {
      return;
    }

    onReaderActivity();

    if (hasAnyActiveReaderTextSelection(event.currentTarget)) {
      return;
    }

    const targetElement = event.target instanceof Element ? event.target : null;

    if (isReaderPageTurnControlTarget(targetElement)) {
      return;
    }

    handleReaderPageTap(event.clientX);
  };

  const handleWheel = (event: WheelEvent<HTMLDivElement>) => {
    onReaderActivity();

    if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) {
      return;
    }

    if (event.cancelable) {
      event.preventDefault();
    }

    if (event.deltaY > 0) {
      goToNextPage();
    } else {
      goToPreviousPage();
    }
  };

  const handleReaderPageTap = (clientX: number) => {
    if (isPagePending) {
      onShowReaderUI();
      return;
    }

    const pointerZone = getReaderPageTurnPointerZone(clientX);

    if (pointerZone === 'center') {
      onShowReaderUI();
      return;
    }

    getReaderPageDirectionFromPointerZone(flow, pointerZone) === 1 ? goToNextPage() : goToPreviousPage();
  };

  return {
    handleClick,
    handlePointerCancel,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
    handleWheel,
  };
}
