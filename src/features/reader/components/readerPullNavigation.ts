import {useEffect, useRef, type RefObject, type TouchEvent} from 'react';

import {messages} from '@/i18n';

export const CHAPTER_PULL_TRIGGER_PX = 48;

const CHAPTER_PULL_CANCEL_THRESHOLD_PX = 8;
const EDGE_TOLERANCE_PX = 2;
const PULL_RESISTANCE_FACTOR = 0.78;

interface UseReaderPullNavigationInput {
  contentContainerRef: RefObject<HTMLDivElement | null>;
  isLoading: boolean;
  isNextChapterAvailable: boolean;
  isPreviousChapterAvailable: boolean;
  onNextChapter: () => void;
  onPreviousChapter: () => void;
  onReaderActivity: () => void;
}

export function useReaderPullNavigation({
  contentContainerRef,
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
    edgeTouchY: null as number | null,
    furthestTouchY: null as number | null,
    isReady: false,
    latestTouchY: null as number | null,
    startTouchY: null as number | null,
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
    const topIndicatorOffset = direction === 'previous' ? offset - CHAPTER_PULL_TRIGGER_PX : -CHAPTER_PULL_TRIGGER_PX;
    const bottomIndicatorOffset = direction === 'next' ? CHAPTER_PULL_TRIGGER_PX - offset : CHAPTER_PULL_TRIGGER_PX;

    contentElement.style.transitionDuration = transitionDuration;
    contentElement.style.transform = 'translateY(0)';

    topIndicatorElement.style.transitionDuration = transitionDuration;
    topIndicatorElement.style.transform = `translateY(${topIndicatorOffset}px)`;
    topLabelElement.textContent = getPullIndicatorLabel('previous', direction === 'previous' && isReady, canNavigate);

    bottomIndicatorElement.style.transitionDuration = transitionDuration;
    bottomIndicatorElement.style.transform = `translateY(${bottomIndicatorOffset}px)`;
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

  const releaseEdgePull = (currentTouchY: number) => {
    edgePullRef.current.canNavigate = false;
    edgePullRef.current.direction = null;
    edgePullRef.current.edgeTouchY = null;
    edgePullRef.current.furthestTouchY = null;
    edgePullRef.current.isReady = false;
    edgePullRef.current.latestTouchY = currentTouchY;
    edgePullRef.current.startTouchY = currentTouchY;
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
    edgePullRef.current.edgeTouchY = null;
    edgePullRef.current.furthestTouchY = null;
    edgePullRef.current.isReady = false;
    edgePullRef.current.latestTouchY = null;
    edgePullRef.current.startTouchY = null;
    schedulePullUi({
      animate,
      canNavigate: false,
      direction: null,
      distance: 0,
      isReady: false,
    });
  };

  const handleReaderTouchStart = (event: TouchEvent<HTMLDivElement>) => {
    const touch = event.touches[0];

    if (!touch) {
      return;
    }

    edgePullRef.current.startTouchY = touch.clientY;
    edgePullRef.current.canNavigate = false;
    edgePullRef.current.direction = null;
    edgePullRef.current.edgeTouchY = null;
    edgePullRef.current.furthestTouchY = null;
    edgePullRef.current.isReady = false;
    edgePullRef.current.latestTouchY = touch.clientY;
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
    const touch = event.touches[0];
    const startTouchY = edgePullRef.current.startTouchY;

    if (!touch || startTouchY === null) {
      return;
    }

    const currentTouchY = touch.clientY;
    edgePullRef.current.latestTouchY = currentTouchY;
    const distanceFromStart = currentTouchY - startTouchY;
    const readerElement = event.currentTarget;
    const isAtTopEdge = readerElement.scrollTop <= EDGE_TOLERANCE_PX;
    const isAtBottomEdge = readerElement.scrollTop + readerElement.clientHeight >= readerElement.scrollHeight - EDGE_TOLERANCE_PX;

    if (edgePullRef.current.direction === 'previous' || edgePullRef.current.direction === 'next') {
      updateActivePull(event, currentTouchY);
      return;
    }

    if (isAtTopEdge && distanceFromStart > 0) {
      startEdgePull(event, currentTouchY, 'previous', isPreviousChapterAvailable);
      return;
    }

    if (isAtBottomEdge && distanceFromStart < 0) {
      startEdgePull(event, currentTouchY, 'next', isNextChapterAvailable);
    }
  };

  const handleReaderTouchEnd = () => {
    const {direction, edgeTouchY, latestTouchY} = edgePullRef.current;

    if (direction === null || edgeTouchY === null || latestTouchY === null || isLoading) {
      resetEdgePull(true);
      return;
    }

    const rawPullDistance = direction === 'previous'
      ? latestTouchY - edgeTouchY
      : edgeTouchY - latestTouchY;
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

  function updateActivePull(event: TouchEvent<HTMLDivElement>, currentTouchY: number) {
    const direction = edgePullRef.current.direction;

    if (direction === 'previous') {
      const furthestTouchY = Math.max(edgePullRef.current.furthestTouchY ?? currentTouchY, currentTouchY);
      edgePullRef.current.furthestTouchY = furthestTouchY;
      const rollbackDistance = Math.max(furthestTouchY - currentTouchY, 0);
      const rawPullDistance = Math.max(currentTouchY - (edgePullRef.current.edgeTouchY ?? currentTouchY), 0);
      applyActivePull(event, direction, rollbackDistance, rawPullDistance, currentTouchY);
      return;
    }

    if (direction === 'next') {
      const furthestTouchY = Math.min(edgePullRef.current.furthestTouchY ?? currentTouchY, currentTouchY);
      edgePullRef.current.furthestTouchY = furthestTouchY;
      const rollbackDistance = Math.max(currentTouchY - furthestTouchY, 0);
      const rawPullDistance = Math.max((edgePullRef.current.edgeTouchY ?? currentTouchY) - currentTouchY, 0);
      applyActivePull(event, direction, rollbackDistance, rawPullDistance, currentTouchY);
    }
  }

  function applyActivePull(
    event: TouchEvent<HTMLDivElement>,
    direction: 'next' | 'previous',
    rollbackDistance: number,
    rawPullDistance: number,
    currentTouchY: number,
  ) {
    if (rollbackDistance >= CHAPTER_PULL_CANCEL_THRESHOLD_PX) {
      releaseEdgePull(currentTouchY);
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
    currentTouchY: number,
    direction: 'next' | 'previous',
    canNavigate: boolean,
  ) {
    if (event.cancelable) {
      event.preventDefault();
    }

    edgePullRef.current.canNavigate = canNavigate;
    edgePullRef.current.direction = direction;
    edgePullRef.current.edgeTouchY = currentTouchY;
    edgePullRef.current.furthestTouchY = currentTouchY;
    edgePullRef.current.isReady = false;
    schedulePullUi({
      animate: false,
      canNavigate,
      direction,
      distance: 0,
      isReady: false,
    });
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
