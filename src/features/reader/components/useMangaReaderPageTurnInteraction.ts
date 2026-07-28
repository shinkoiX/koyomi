import {useRef, type MouseEvent, type PointerEvent, type WheelEvent} from 'react';

import type {ReaderPageFlow} from '@/features/reader/models/readerPageFlow';

import {clampReaderPageOffset} from './readerPageDom';
import {
  getReaderPageDirectionFromDelta,
  getReaderPageDirectionFromPointerZone,
} from './readerPageTurnFlow';
import {
  getReaderPageTurnPointerZone,
  isReaderPageTurnControlTarget,
} from './readerPageTurnPointer';
import {
  getReaderPinchState,
  trackReaderTouchPointer,
  type ReaderPinchState,
  type ReaderTouchPoint,
} from './readerPinchGesture';
import {
  type ReaderPageSlideState,
} from './useReaderPageSlide';
import {useReaderPointerClickGuard} from './useReaderPointerClickGuard';
import {
  readerTouchTapMovementLimitPx,
  useReaderTouchClickGuard,
} from './useReaderTouchClickGuard';

interface MangaReaderPageZoomInteraction {
  isZoomed: () => boolean;
  panBy: (deltaX: number, deltaY: number) => boolean;
  pinchZoomAt: (
    clientX: number,
    clientY: number,
    scaleFactor: number,
    deltaX: number,
    deltaY: number,
  ) => boolean;
  zoomByWheel: (clientX: number, clientY: number, deltaY: number) => boolean;
}

interface UseMangaReaderPageTurnInteractionInput {
  clearSettleTimeout: () => void;
  commitPage: (pageIndex: number) => boolean;
  createDraggingSlide: (
    basePage: number,
    targetPage: number,
    direction: -1 | 1,
    offsetPx: number,
  ) => ReaderPageSlideState;
  currentPage: number;
  goToNextPage: () => void;
  goToPreviousPage: () => void;
  isChapterTurnActive: () => boolean;
  isPagePending: boolean;
  isPointerInteractionBlocked: (pointerId: number) => boolean;
  onReaderActivity: () => void;
  onShowReaderUI: () => void;
  pageCount: number;
  pageZoom: MangaReaderPageZoomInteraction;
  settleSlide: (slide: ReaderPageSlideState, shouldCommit: boolean) => void;
  slideStateRef: {current: ReaderPageSlideState | null};
  turnFlow: ReaderPageFlow;
  updateSlideState: (slide: ReaderPageSlideState | null) => void;
}

type ReaderPointerState = {
  id: number;
  mode: 'pan';
  moved: boolean;
  x: number;
  y: number;
} | {
  basePage: number;
  id: number;
  mode: 'pageTurn';
  moved: boolean;
  x: number;
  y: number;
};

export function useMangaReaderPageTurnInteraction({
  clearSettleTimeout,
  commitPage,
  createDraggingSlide,
  currentPage,
  goToNextPage,
  goToPreviousPage,
  isChapterTurnActive,
  isPagePending,
  isPointerInteractionBlocked,
  onReaderActivity,
  onShowReaderUI,
  pageCount,
  pageZoom,
  settleSlide,
  slideStateRef,
  turnFlow,
  updateSlideState,
}: UseMangaReaderPageTurnInteractionInput) {
  const {ignoreTouchClick, shouldIgnoreTouchClick} = useReaderTouchClickGuard();
  const {ignorePointerClick, shouldIgnorePointerClick} = useReaderPointerClickGuard();
  const pointerRef = useRef<ReaderPointerState | null>(null);
  const pinchRef = useRef<ReaderPinchState | null>(null);
  const touchPointersRef = useRef<Map<number, ReaderTouchPoint>>(new Map());

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    const targetElement = event.target instanceof Element ? event.target : null;

    if (isReaderPageTurnControlTarget(targetElement)) {
      return;
    }

    if (event.pointerType !== 'mouse') {
      onReaderActivity();
    }

    if (event.pointerType === 'touch') {
      if (event.isPrimary) {
        resetStaleTouchInteraction(event);
      }

      trackTouchPointer(event, event.isPrimary);

      if (touchPointersRef.current.size >= 2) {
        startPinch(event);
        return;
      }
    }

    if (isPagePending || isChapterTurnActive()) {
      return;
    }

    if (pageZoom.isZoomed()) {
      startPanPointer(event);
      return;
    }

    if (
      event.pointerType === 'mouse' ||
      !event.isPrimary ||
      pointerRef.current
    ) {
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
      mode: 'pageTurn',
      moved: false,
      x: event.clientX,
      y: event.clientY,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (isPointerInteractionBlocked(event.pointerId)) {
      if (event.cancelable) {
        event.preventDefault();
      }

      event.stopPropagation();
      return;
    }

    if (event.pointerType === 'touch') {
      trackTouchPointer(event);

      if (pinchRef.current) {
        updatePinch(event);
        return;
      }
    }

    const pointer = pointerRef.current;

    if (!pointer || pointer.id !== event.pointerId) {
      return;
    }

    onReaderActivity();

    if (pointer.mode === 'pan') {
      const deltaX = event.clientX - pointer.x;
      const deltaY = event.clientY - pointer.y;

      if (Math.hypot(deltaX, deltaY) > 2) {
        pointer.moved = true;
      }

      pointer.x = event.clientX;
      pointer.y = event.clientY;

      if (event.cancelable) {
        event.preventDefault();
      }

      event.stopPropagation();
      pageZoom.panBy(deltaX, deltaY);
      return;
    }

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

    const direction = getReaderPageDirectionFromDelta(turnFlow, deltaX);
    const targetPage = pointer.basePage + direction;

    if (targetPage < 0 || targetPage >= pageCount) {
      updateSlideState(null);
      return;
    }

    event.preventDefault();
    updateSlideState(createDraggingSlide(pointer.basePage, targetPage, direction, clampReaderPageOffset(deltaX)));
  };

  const handlePointerUp = (event: PointerEvent<HTMLDivElement>) => {
    if (isPointerInteractionBlocked(event.pointerId)) {
      touchPointersRef.current.delete(event.pointerId);
      pointerRef.current = null;
      pinchRef.current = getReaderPinchState(touchPointersRef.current);
      ignorePointerClick(event.clientX, event.clientY);
      ignoreTouchClick(event);
      releasePointer(event);

      if (slideStateRef.current) {
        settleSlide(slideStateRef.current, false);
      }

      if (event.cancelable) {
        event.preventDefault();
      }

      event.stopPropagation();
      return;
    }

    if (event.pointerType === 'touch') {
      touchPointersRef.current.delete(event.pointerId);
    }

    if (pinchRef.current) {
      ignorePointerClick(event.clientX, event.clientY);
      ignoreTouchClick(event);
      releasePointer(event);

      if (event.cancelable) {
        event.preventDefault();
      }

      event.stopPropagation();
      pinchRef.current = getReaderPinchState(touchPointersRef.current);
      return;
    }

    const activePointer = pointerRef.current;
    pointerRef.current = null;

    if (event.pointerType !== 'mouse') {
      onReaderActivity();
    }

    if (!activePointer || activePointer.id !== event.pointerId) {
      releasePointer(event);
      return;
    }

    releasePointer(event);

    if (activePointer.mode === 'pan') {
      if (activePointer.moved) {
        ignorePointerClick(event.clientX, event.clientY);

        if (event.pointerType !== 'mouse') {
          ignoreTouchClick(event);
        }

        event.stopPropagation();

        if (event.cancelable) {
          event.preventDefault();
        }
      }

      return;
    }

    const deltaX = event.clientX - activePointer.x;
    const deltaY = event.clientY - activePointer.y;
    const movement = Math.hypot(deltaX, deltaY);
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
      getReaderPageDirectionFromDelta(turnFlow, deltaX) === 1 ? goToNextPage() : goToPreviousPage();
      return;
    }

    if (event.pointerType !== 'mouse' && movement <= readerTouchTapMovementLimitPx) {
      ignoreTouchClick(event);
      event.stopPropagation();
      event.preventDefault();
      handleReaderPageTap(event.clientX);
      return;
    }

    if (event.pointerType !== 'mouse' && activePointer.moved) {
      ignoreTouchClick(event);
      event.stopPropagation();
      event.preventDefault();
    }
  };

  const handlePointerCancel = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'touch') {
      touchPointersRef.current.delete(event.pointerId);
    }

    if (event.pointerType !== 'mouse') {
      onReaderActivity();
    }

    releasePointer(event);

    if (pointerRef.current?.id === event.pointerId) {
      pointerRef.current = null;
    }

    pinchRef.current = getReaderPinchState(touchPointersRef.current);

    if (slideStateRef.current) {
      settleSlide(slideStateRef.current, false);
    }
  };

  const handleClick = (event: MouseEvent<HTMLDivElement>) => {
    if (shouldIgnoreTouchClick(event) || shouldIgnorePointerClick(event)) {
      return;
    }

    onReaderActivity();

    const targetElement = event.target instanceof Element ? event.target : null;

    if (isReaderPageTurnControlTarget(targetElement)) {
      return;
    }

    if (pageZoom.isZoomed()) {
      onShowReaderUI();
      return;
    }

    handleReaderPageTap(event.clientX);
  };

  const handleWheel = (event: WheelEvent<HTMLDivElement>) => {
    onReaderActivity();

    if (event.ctrlKey) {
      if (event.cancelable) {
        event.preventDefault();
      }

      event.stopPropagation();
      pageZoom.zoomByWheel(event.clientX, event.clientY, event.deltaY);
      return;
    }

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

  function handleReaderPageTap(clientX: number) {
    if (isPagePending) {
      onShowReaderUI();
      return;
    }

    const pointerZone = getReaderPageTurnPointerZone(clientX);

    if (pointerZone === 'center') {
      onShowReaderUI();
      return;
    }

    getReaderPageDirectionFromPointerZone(turnFlow, pointerZone) === 1 ? goToNextPage() : goToPreviousPage();
  }

  function startPanPointer(event: PointerEvent<HTMLDivElement>) {
    pointerRef.current = {
      id: event.pointerId,
      mode: 'pan',
      moved: false,
      x: event.clientX,
      y: event.clientY,
    };
    event.currentTarget.setPointerCapture(event.pointerId);

    if (event.cancelable) {
      event.preventDefault();
    }

    event.stopPropagation();
  }

  function startPinch(event: PointerEvent<HTMLDivElement>) {
    const nextPinch = getReaderPinchState(touchPointersRef.current);

    if (!nextPinch) {
      return;
    }

    const activeSlide = slideStateRef.current;

    if (activeSlide?.phase === 'dragging') {
      settleSlide(activeSlide, false);
    }

    pointerRef.current = null;
    pinchRef.current = nextPinch;
    ignorePointerClick(event.clientX, event.clientY);
    ignoreTouchClick(event);

    if (event.cancelable) {
      event.preventDefault();
    }

    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function updatePinch(event: PointerEvent<HTMLDivElement>) {
    const currentPinch = pinchRef.current;
    const nextPinch = getReaderPinchState(touchPointersRef.current);

    if (!currentPinch || !nextPinch || currentPinch.distance <= 0) {
      return;
    }

    onReaderActivity();

    if (event.cancelable) {
      event.preventDefault();
    }

    event.stopPropagation();
    pageZoom.pinchZoomAt(
      nextPinch.centerX,
      nextPinch.centerY,
      nextPinch.distance / currentPinch.distance,
      nextPinch.centerX - currentPinch.centerX,
      nextPinch.centerY - currentPinch.centerY,
    );
    pinchRef.current = nextPinch;
  }

  function trackTouchPointer(
    event: PointerEvent<HTMLDivElement>,
    startsSequence = false,
  ) {
    trackReaderTouchPointer(
      touchPointersRef.current,
      event.pointerId,
      {x: event.clientX, y: event.clientY},
      startsSequence,
    );
  }

  function resetStaleTouchInteraction(event: PointerEvent<HTMLDivElement>) {
    if (
      touchPointersRef.current.size === 0
      && !pointerRef.current
      && !pinchRef.current
    ) {
      return;
    }

    for (const pointerId of touchPointersRef.current.keys()) {
      if (event.currentTarget.hasPointerCapture(pointerId)) {
        event.currentTarget.releasePointerCapture(pointerId);
      }
    }

    touchPointersRef.current.clear();
    pointerRef.current = null;
    pinchRef.current = null;

    if (slideStateRef.current?.phase === 'dragging') {
      updateSlideState(null);
    }
  }

  return {
    handleClick,
    handlePointerCancel,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
    handleWheel,
  };
}

function releasePointer(event: PointerEvent<HTMLDivElement>) {
  if (event.currentTarget.hasPointerCapture(event.pointerId)) {
    event.currentTarget.releasePointerCapture(event.pointerId);
  }
}
