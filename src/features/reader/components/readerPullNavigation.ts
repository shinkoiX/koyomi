import {useEffect, useRef, type RefObject, type Touch, type TouchEvent} from 'react';

import {
  getReaderMaxScrollOffset,
  getReaderScrollOffset,
  type ReaderScrollAxis,
} from '@/features/reader/models/readerScrollAxis';
import {messages} from '@/i18n';

export const CHAPTER_PULL_TRIGGER_PX = 48;

const CHAPTER_PULL_CANCEL_THRESHOLD_PX = 8;
const EDGE_TOLERANCE_PX = 2;
const PULL_RESISTANCE_FACTOR = 0.78;

interface UseReaderPullNavigationInput {
  axis?: ReaderScrollAxis;
  contentContainerRef: RefObject<HTMLDivElement | null>;
  isEnabled?: boolean;
  isLoading: boolean;
  isNextChapterAvailable: boolean;
  isPreviousChapterAvailable: boolean;
  onNextChapter: () => void;
  onPreviousChapter: () => void;
  onReaderActivity: () => void;
}

export function useReaderPullNavigation({
  axis = 'vertical',
  contentContainerRef,
  isEnabled = true,
  isLoading,
  isNextChapterAvailable,
  isPreviousChapterAvailable,
  onNextChapter,
  onPreviousChapter,
  onReaderActivity,
}: UseReaderPullNavigationInput) {
  const edgePullRef = useRef({
    canNavigate: false,
    direction: null as 'next' | 'previous' | null,
    edgeTouchOffset: null as number | null,
    furthestTouchOffset: null as number | null,
    isReady: false,
    latestTouchOffset: null as number | null,
    startTouchOffset: null as number | null,
  });
  const topPullIndicatorRef = useRef<HTMLDivElement | null>(null);
  const topPullLabelRef = useRef<HTMLDivElement | null>(null);
  const bottomPullIndicatorRef = useRef<HTMLDivElement | null>(null);
  const bottomPullLabelRef = useRef<HTMLDivElement | null>(null);
  const pendingPullUiRef = useRef({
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

  const applyPullResistance = (distance: number) => Math.min(distance * PULL_RESISTANCE_FACTOR, CHAPTER_PULL_TRIGGER_PX);

  const applyPullUi = () => {
    pullAnimationFrameRef.current = null;

    const contentElement = contentContainerRef.current;
    const topIndicatorElement = topPullIndicatorRef.current;
    const bottomIndicatorElement = bottomPullIndicatorRef.current;
    const topLabelElement = topPullLabelRef.current;
    const bottomLabelElement = bottomPullLabelRef.current;

    if (!contentElement || !topIndicatorElement || !bottomIndicatorElement || !topLabelElement || !bottomLabelElement) {
      return;
    }

    const {animate, canNavigate, direction, distance, isReady} = pendingPullUiRef.current;
    const offset = Math.min(distance, CHAPTER_PULL_TRIGGER_PX);
    const transitionDuration = animate ? '160ms' : '0ms';
    const previousIndicatorOffset = axis === 'horizontal'
      ? (direction === 'previous' ? CHAPTER_PULL_TRIGGER_PX - offset : CHAPTER_PULL_TRIGGER_PX)
      : (direction === 'previous' ? offset - CHAPTER_PULL_TRIGGER_PX : -CHAPTER_PULL_TRIGGER_PX);
    const nextIndicatorOffset = axis === 'horizontal'
      ? (direction === 'next' ? offset - CHAPTER_PULL_TRIGGER_PX : -CHAPTER_PULL_TRIGGER_PX)
      : (direction === 'next' ? CHAPTER_PULL_TRIGGER_PX - offset : CHAPTER_PULL_TRIGGER_PX);
    const transformAxis = axis === 'horizontal' ? 'X' : 'Y';

    contentElement.style.transitionDuration = transitionDuration;
    contentElement.style.transform = 'translate3d(0, 0, 0)';

    topIndicatorElement.style.transitionDuration = transitionDuration;
    topIndicatorElement.style.transform = `translate${transformAxis}(${previousIndicatorOffset}px)`;
    topLabelElement.textContent = getPullIndicatorLabel('previous', direction === 'previous' && isReady, canNavigate);

    bottomIndicatorElement.style.transitionDuration = transitionDuration;
    bottomIndicatorElement.style.transform = `translate${transformAxis}(${nextIndicatorOffset}px)`;
    bottomLabelElement.textContent = getPullIndicatorLabel('next', direction === 'next' && isReady, canNavigate);
  };

  const schedulePullUi = (input: {
    animate: boolean;
    canNavigate: boolean;
    direction: 'next' | 'previous' | null;
    distance: number;
    isReady: boolean;
  }) => {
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
    edgePullRef.current.furthestTouchOffset = null;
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
    edgePullRef.current.canNavigate = false;
    edgePullRef.current.direction = null;
    edgePullRef.current.edgeTouchOffset = null;
    edgePullRef.current.furthestTouchOffset = null;
    edgePullRef.current.isReady = false;
    edgePullRef.current.latestTouchOffset = null;
    edgePullRef.current.startTouchOffset = null;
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
    edgePullRef.current.furthestTouchOffset = null;
    edgePullRef.current.isReady = false;
    edgePullRef.current.latestTouchOffset = touchOffset;
    onReaderActivity();
    schedulePullUi({
      animate: false,
      canNavigate: false,
      direction: null,
      distance: 0,
      isReady: false,
    });
  };

  const handleReaderTouchMove = (event: TouchEvent<HTMLDivElement>) => {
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
    const readerElement = event.currentTarget;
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

  return {
    bottomPullIndicatorRef,
    bottomPullLabelRef,
    handleReaderTouchEnd,
    handleReaderTouchMove,
    handleReaderTouchStart,
    resetEdgePull,
    topPullIndicatorRef,
    topPullLabelRef,
  };

  function updateActivePull(event: TouchEvent<HTMLDivElement>, currentTouchOffset: number) {
    const direction = edgePullRef.current.direction;

    if (direction === 'previous') {
      updateDirectionalPull(event, direction, currentTouchOffset);
      return;
    }

    if (direction === 'next') {
      updateDirectionalPull(event, direction, currentTouchOffset);
    }
  }

  function updateDirectionalPull(
    event: TouchEvent<HTMLDivElement>,
    direction: 'next' | 'previous',
    currentTouchOffset: number,
  ) {
    const isPositivePull = getIsPositivePull(direction);
    const furthestTouchOffset = isPositivePull
      ? Math.max(edgePullRef.current.furthestTouchOffset ?? currentTouchOffset, currentTouchOffset)
      : Math.min(edgePullRef.current.furthestTouchOffset ?? currentTouchOffset, currentTouchOffset);

    edgePullRef.current.furthestTouchOffset = furthestTouchOffset;

    const rollbackDistance = isPositivePull
      ? Math.max(furthestTouchOffset - currentTouchOffset, 0)
      : Math.max(currentTouchOffset - furthestTouchOffset, 0);
    const rawPullDistance = getRawPullDistance(
      direction,
      edgePullRef.current.edgeTouchOffset ?? currentTouchOffset,
      currentTouchOffset,
    );

    applyActivePull(event, direction, rollbackDistance, rawPullDistance, currentTouchOffset);
  }

  function applyActivePull(
    event: TouchEvent<HTMLDivElement>,
    direction: 'next' | 'previous',
    rollbackDistance: number,
    rawPullDistance: number,
    currentTouchOffset: number,
  ) {
    if (rollbackDistance >= CHAPTER_PULL_CANCEL_THRESHOLD_PX) {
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
    event: TouchEvent<HTMLDivElement>,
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
    edgePullRef.current.furthestTouchOffset = currentTouchOffset;
    edgePullRef.current.isReady = false;
    schedulePullUi({
      animate: false,
      canNavigate,
      direction,
      distance: 0,
      isReady: false,
    });
  }

  function getTouchOffset(touch: Touch) {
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

export function getPullIndicatorLabel(direction: 'next' | 'previous', isReady: boolean, canNavigate: boolean) {
  if (!canNavigate) {
    return direction === 'previous' ? messages.reader.pull.firstChapter : messages.reader.pull.lastChapter;
  }

  if (direction === 'previous') {
    return isReady ? messages.reader.pull.releasePrevious : messages.reader.pull.pullPrevious;
  }

  return isReady ? messages.reader.pull.releaseNext : messages.reader.pull.pullNext;
}
