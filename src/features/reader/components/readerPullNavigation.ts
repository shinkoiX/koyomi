import {useEffect, useRef, type RefObject, type Touch, type TouchEvent} from 'react';

import {
  getReaderMaxScrollOffset,
  getReaderScrollOffset,
  type ReaderScrollAxis,
} from '@/features/reader/models/readerScrollAxis';
import {applyReaderPullPresentation, CHAPTER_PULL_TRIGGER_PX, type ReaderPullUiState} from './readerPullPresentation';

const EDGE_TOLERANCE_PX = 2;
const PULL_RESISTANCE_FACTOR = 0.78;

interface UseReaderPullNavigationInput {
  axis?: ReaderScrollAxis;
  contentRef: RefObject<HTMLDivElement | null>;
  viewportRef: RefObject<HTMLDivElement | null>;
  isEnabled?: boolean;
  isLoading: boolean;
  isNextChapterAvailable: boolean;
  hasNextBook?: boolean;
  hasPreviousBook?: boolean;
  isPreviousChapterAvailable: boolean;
  onNextChapter: () => void;
  onPreviousChapter: () => void;
  onReaderActivity: () => void;
}

export function useReaderPullNavigation({
  axis = 'vertical',
  contentRef,
  viewportRef,
  isEnabled = true,
  isLoading,
  isNextChapterAvailable,
  hasNextBook,
  hasPreviousBook,
  isPreviousChapterAvailable,
  onNextChapter,
  onPreviousChapter,
  onReaderActivity,
}: UseReaderPullNavigationInput) {
  const edgePullRef = useRef({
    canNavigate: false,
    direction: null as 'next' | 'previous' | null,
    edgeTouchOffset: null as number | null,
    isReady: false,
    latestTouchOffset: null as number | null,
    startTouchOffset: null as number | null,
  });
  const topPullIndicatorRef = useRef<HTMLDivElement | null>(null);
  const bottomPullIndicatorRef = useRef<HTMLDivElement | null>(null);
  const pendingPullUiRef = useRef<ReaderPullUiState>({
    animate: false,
    canNavigate: false,
    direction: null as 'next' | 'previous' | null,
    distance: 0,
    isReady: false,
  });
  const pullAnimationFrameRef = useRef<number | null>(null);

  useEffect(() => () => {
    if (pullAnimationFrameRef.current !== null) {
      cancelAnimationFrame(pullAnimationFrameRef.current);
    }
  }, []);

  const applyPullResistance = (distance: number) => distance * PULL_RESISTANCE_FACTOR;

  const applyPullUi = () => {
    pullAnimationFrameRef.current = null;

    const topIndicatorElement = topPullIndicatorRef.current;
    const bottomIndicatorElement = bottomPullIndicatorRef.current;
    const contentElement = contentRef.current;
    if (!topIndicatorElement || !bottomIndicatorElement || !contentElement) {
      return;
    }

    applyReaderPullPresentation(
      axis,
      pendingPullUiRef.current,
      topIndicatorElement,
      bottomIndicatorElement,
      contentElement,
      hasNextBook,
      hasPreviousBook,
    );
  };

  const schedulePullUi = (input: ReaderPullUiState) => {
    pendingPullUiRef.current = input;

    if (pullAnimationFrameRef.current !== null) {
      return;
    }

    pullAnimationFrameRef.current = requestAnimationFrame(applyPullUi);
  };

  const releaseEdgePull = (currentTouchOffset: number) => {
    edgePullRef.current.canNavigate = false;
    edgePullRef.current.direction = null;
    edgePullRef.current.edgeTouchOffset = null;
    edgePullRef.current.isReady = false;
    edgePullRef.current.latestTouchOffset = currentTouchOffset;
    edgePullRef.current.startTouchOffset = currentTouchOffset;
    schedulePullUi({
      animate: false,
      canNavigate: false,
      direction: null,
      distance: 0,
      isReady: false,
    });
  };

  const resetEdgePull = (animate: boolean) => {
    const hadActivePull = edgePullRef.current.direction !== null;

    edgePullRef.current.canNavigate = false;
    edgePullRef.current.direction = null;
    edgePullRef.current.edgeTouchOffset = null;
    edgePullRef.current.isReady = false;
    edgePullRef.current.latestTouchOffset = null;
    edgePullRef.current.startTouchOffset = null;

    if (!hadActivePull) {
      return;
    }

    schedulePullUi({
      animate,
      canNavigate: false,
      direction: null,
      distance: 0,
      isReady: false,
    });
  };

  const handleReaderTouchStart = (event: TouchEvent<HTMLDivElement>) => {
    if (!isEnabled) {
      return;
    }

    const touch = event.touches[0];

    if (!touch) {
      return;
    }

    const touchOffset = getTouchOffset(touch);

    edgePullRef.current.startTouchOffset = touchOffset;
    edgePullRef.current.canNavigate = false;
    edgePullRef.current.direction = null;
    edgePullRef.current.edgeTouchOffset = null;
    edgePullRef.current.isReady = false;
    edgePullRef.current.latestTouchOffset = touchOffset;
    onReaderActivity();
  };

  const handleReaderTouchMove = (event: globalThis.TouchEvent) => {
    if (!isEnabled) {
      return;
    }

    const touch = event.touches[0];
    const startTouchOffset = edgePullRef.current.startTouchOffset;

    if (!touch || startTouchOffset === null) {
      return;
    }

    const currentTouchOffset = getTouchOffset(touch);
    edgePullRef.current.latestTouchOffset = currentTouchOffset;
    const distanceFromStart = currentTouchOffset - startTouchOffset;
    const readerElement = viewportRef.current!;
    const isAtTopEdge = isAtPreviousEdge(readerElement);
    const isAtBottomEdge = isAtNextEdge(readerElement);

    if (edgePullRef.current.direction === 'previous' || edgePullRef.current.direction === 'next') {
      updateActivePull(event, currentTouchOffset);
      return;
    }

    if (isAtTopEdge && isPreviousPull(distanceFromStart)) {
      startEdgePull(event, currentTouchOffset, 'previous', isPreviousChapterAvailable);
      return;
    }

    if (isAtBottomEdge && isNextPull(distanceFromStart)) {
      startEdgePull(event, currentTouchOffset, 'next', isNextChapterAvailable);
    }
  };

  const handleReaderTouchEnd = () => {
    if (!isEnabled) {
      resetEdgePull(false);
      return;
    }

    const {direction, edgeTouchOffset, latestTouchOffset} = edgePullRef.current;

    if (direction === null || edgeTouchOffset === null || latestTouchOffset === null || isLoading) {
      resetEdgePull(true);
      return;
    }

    const rawPullDistance = getRawPullDistance(direction, edgeTouchOffset, latestTouchOffset);
    const pullDistance = applyPullResistance(rawPullDistance);

    if (edgePullRef.current.canNavigate && pullDistance >= CHAPTER_PULL_TRIGGER_PX) {
      resetEdgePull(false);

      if (direction === 'previous') {
        onPreviousChapter();
      } else {
        onNextChapter();
      }
      return;
    }

    resetEdgePull(true);
  };

  const touchMoveHandlerRef = useRef(handleReaderTouchMove);
  useEffect(() => {
    touchMoveHandlerRef.current = handleReaderTouchMove;
  });

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!isEnabled || !viewport) return;

    const onTouchMove = (event: globalThis.TouchEvent) => touchMoveHandlerRef.current(event);
    viewport.addEventListener('touchmove', onTouchMove, {passive: false});
    return () => viewport.removeEventListener('touchmove', onTouchMove);
  }, [isEnabled, viewportRef]);

  return {
    bottomPullIndicatorRef,
    handleReaderTouchEnd,
    handleReaderTouchStart,
    resetEdgePull,
    topPullIndicatorRef,
  };

  function updateActivePull(event: globalThis.TouchEvent, currentTouchOffset: number) {
    const direction = edgePullRef.current.direction!;
    const rawPullDistance = getRawPullDistance(
      direction,
      edgePullRef.current.edgeTouchOffset ?? currentTouchOffset,
      currentTouchOffset,
    );

    if (rawPullDistance === 0) {
      releaseEdgePull(currentTouchOffset);
      return;
    }

    if (event.cancelable) {
      event.preventDefault();
    }

    const pullDistance = applyPullResistance(rawPullDistance);
    const isReady = edgePullRef.current.canNavigate && pullDistance >= CHAPTER_PULL_TRIGGER_PX;
    edgePullRef.current.isReady = isReady;
    schedulePullUi({
      animate: false,
      canNavigate: edgePullRef.current.canNavigate,
      direction,
      distance: pullDistance,
      isReady,
    });
  }

  function startEdgePull(
    event: globalThis.TouchEvent,
    currentTouchOffset: number,
    direction: 'next' | 'previous',
    canNavigate: boolean,
  ) {
    if (event.cancelable) {
      event.preventDefault();
    }

    edgePullRef.current.canNavigate = canNavigate;
    edgePullRef.current.direction = direction;
    edgePullRef.current.edgeTouchOffset = currentTouchOffset;
    edgePullRef.current.isReady = false;
    schedulePullUi({
      animate: false,
      canNavigate,
      direction,
      distance: 0,
      isReady: false,
    });
  }

  function getTouchOffset(touch: Pick<Touch, 'clientX' | 'clientY'>) {
    return axis === 'horizontal' ? touch.clientX : touch.clientY;
  }

  function isAtPreviousEdge(readerElement: HTMLDivElement) {
    if (axis === 'horizontal') {
      return getReaderScrollOffset(readerElement, axis) <= EDGE_TOLERANCE_PX;
    }

    return readerElement.scrollTop <= EDGE_TOLERANCE_PX;
  }

  function isAtNextEdge(readerElement: HTMLDivElement) {
    if (axis === 'horizontal') {
      const maxScrollOffset = getReaderMaxScrollOffset(readerElement, axis);
      return getReaderScrollOffset(readerElement, axis) >= maxScrollOffset - EDGE_TOLERANCE_PX;
    }

    return readerElement.scrollTop + readerElement.clientHeight >= readerElement.scrollHeight - EDGE_TOLERANCE_PX;
  }

  function isPreviousPull(distanceFromStart: number) {
    return axis === 'horizontal' ? distanceFromStart < 0 : distanceFromStart > 0;
  }

  function isNextPull(distanceFromStart: number) {
    return axis === 'horizontal' ? distanceFromStart > 0 : distanceFromStart < 0;
  }

  function getIsPositivePull(direction: 'next' | 'previous') {
    return axis === 'horizontal' ? direction === 'next' : direction === 'previous';
  }

  function getRawPullDistance(
    direction: 'next' | 'previous',
    edgeTouchOffset: number,
    latestTouchOffset: number,
  ) {
    return getIsPositivePull(direction)
      ? Math.max(latestTouchOffset - edgeTouchOffset, 0)
      : Math.max(edgeTouchOffset - latestTouchOffset, 0);
  }
}
