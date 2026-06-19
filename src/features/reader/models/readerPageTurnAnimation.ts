import {
  getReaderCurrentPageIndex,
  getReaderPageOffset,
  getReaderPageOffsetForIndex,
} from './readerPageTurnMetrics';

interface ReaderPageTurnTransition {
  animation: Animation | null;
  contentContainerElement: HTMLElement;
  currentPageIndex: number;
  currentOffset: number;
  isCleanedUp: boolean;
  overlayElement: HTMLElement;
  previousVisibility: string;
  readerElement: HTMLDivElement;
  targetOffset: number;
  targetPageIndex: number;
  trackElement: HTMLElement;
}

const readerPageTurnAnimations = new WeakMap<HTMLDivElement, ReaderPageTurnTransition>();
const readerPageTurnSettledCallbacks = new WeakMap<HTMLDivElement, Set<() => void>>();
const readerChapterTurnAnimations = new WeakMap<HTMLDivElement, Animation>();
const readerPageTurnSlideDurationMs = 340;
const readerChapterTurnDurationMs = 360;

export function animateReaderPageTurn(
  readerElement: HTMLDivElement,
  targetPageIndex: number,
  targetOffset: number,
) {
  const currentPageIndex = getReaderCurrentPageIndex(readerElement);

  if (currentPageIndex === targetPageIndex || Math.abs(targetOffset - getReaderPageOffset(readerElement)) < 1) {
    readerElement.scrollLeft = targetOffset;
    return;
  }

  const transition = createReaderPageTurnTransition(readerElement, currentPageIndex, targetPageIndex);

  if (!transition) {
    readerElement.scrollLeft = targetOffset;
    return;
  }

  readerPageTurnAnimations.set(readerElement, transition);
  animateReaderPageTurnTransition(
    transition,
    getReaderPageTurnSettleOffset(readerElement, transition),
    true,
  );
}

export function cancelReaderPageTurnAnimation(readerElement: HTMLDivElement, flushSettledCallbacks = true) {
  const transition = readerPageTurnAnimations.get(readerElement);

  if (!transition) {
    return;
  }

  cleanupReaderPageTurnTransition(transition, flushSettledCallbacks);
}

export function isReaderPageTurnAnimating(readerElement: HTMLDivElement) {
  return readerPageTurnAnimations.has(readerElement);
}

export function isReaderPageTurnTransitioning(readerElement: HTMLDivElement) {
  return isReaderPageTurnAnimating(readerElement) || readerChapterTurnAnimations.has(readerElement);
}

export function runAfterReaderPageTurnSettled(readerElement: HTMLDivElement, callback: () => void) {
  const chapterTurnAnimation = readerChapterTurnAnimations.get(readerElement);

  if (chapterTurnAnimation) {
    let isCancelled = false;

    void chapterTurnAnimation.finished.then(() => {
      if (!isCancelled) {
        callback();
      }
    }, () => undefined);

    return () => {
      isCancelled = true;
    };
  }

  if (!readerPageTurnAnimations.has(readerElement)) {
    const frameId = window.requestAnimationFrame(callback);

    return () => {
      window.cancelAnimationFrame(frameId);
    };
  }

  const callbacks = readerPageTurnSettledCallbacks.get(readerElement) ?? new Set<() => void>();
  callbacks.add(callback);
  readerPageTurnSettledCallbacks.set(readerElement, callbacks);

  return () => {
    callbacks.delete(callback);

    if (callbacks.size === 0) {
      readerPageTurnSettledCallbacks.delete(readerElement);
    }
  };
}

export function flushReaderPageTurnSettledCallbacks(readerElement: HTMLDivElement) {
  const callbacks = readerPageTurnSettledCallbacks.get(readerElement);

  if (!callbacks) {
    return;
  }

  readerPageTurnSettledCallbacks.delete(readerElement);

  for (const callback of callbacks) {
    callback();
  }
}

export function dragReaderPageTurn(
  readerElement: HTMLDivElement,
  currentPageIndex: number,
  targetPageIndex: number,
  offsetPx: number,
) {
  const existingTransition = readerPageTurnAnimations.get(readerElement);

  if (
    existingTransition &&
    (
      existingTransition.currentPageIndex !== currentPageIndex ||
      existingTransition.targetPageIndex !== targetPageIndex
    )
  ) {
    cleanupReaderPageTurnTransition(existingTransition, false);
  }

  const transition = readerPageTurnAnimations.get(readerElement)
    ?? createReaderPageTurnTransition(readerElement, currentPageIndex, targetPageIndex);

  if (!transition) {
    return false;
  }

  readerPageTurnAnimations.set(readerElement, transition);
  setReaderPageTurnTrackOffset(readerElement, transition, offsetPx);
  return true;
}

export function settleReaderPageTurnDrag(readerElement: HTMLDivElement, shouldCommit: boolean) {
  const transition = readerPageTurnAnimations.get(readerElement);

  if (!transition) {
    return false;
  }

  animateReaderPageTurnTransition(
    transition,
    shouldCommit ? getReaderPageTurnSettleOffset(readerElement, transition) : 0,
    shouldCommit,
  );
  return true;
}

export function cancelReaderPageTurnDrag(readerElement: HTMLDivElement) {
  const transition = readerPageTurnAnimations.get(readerElement);

  if (!transition) {
    return false;
  }

  transition.readerElement.scrollLeft = transition.currentOffset;
  cleanupReaderPageTurnTransition(transition, false);
  return true;
}

export function turnReaderPageToAdjacentChapter(
  readerElement: HTMLDivElement,
  direction: 'next' | 'previous',
  onTurnStarted: () => void,
) {
  if (isReaderPageTurnTransitioning(readerElement)) {
    return false;
  }

  const contentContainerElement = readerElement.querySelector<HTMLElement>('.reader-content-container');

  if (!contentContainerElement) {
    onTurnStarted();
    return true;
  }

  const overlayElement = document.createElement('div');
  overlayElement.className = 'reader-chapter-page-turn-overlay';

  const cloneElement = contentContainerElement.cloneNode(true) as HTMLElement;
  cloneElement.classList.add('reader-chapter-page-turn-clone');

  const contentRect = contentContainerElement.getBoundingClientRect();
  cloneElement.style.left = `${contentRect.left}px`;
  cloneElement.style.top = `${contentRect.top}px`;
  cloneElement.style.width = `${contentRect.width}px`;
  cloneElement.style.height = `${contentRect.height}px`;

  overlayElement.appendChild(cloneElement);
  readerElement.appendChild(overlayElement);

  const previousVisibility = contentContainerElement.style.visibility;
  contentContainerElement.style.visibility = 'hidden';

  const offsetPx = (direction === 'next' ? -1 : 1) * Math.max(readerElement.clientWidth, 1);
  const animation = cloneElement.animate([
    {transform: 'translate3d(0, 0, 0)'},
    {transform: `translate3d(${offsetPx}px, 0, 0)`},
  ], {
    duration: readerChapterTurnDurationMs,
    easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
  });
  let hasStartedTurn = false;

  const startTurn = () => {
    if (hasStartedTurn) {
      return;
    }

    hasStartedTurn = true;
    onTurnStarted();
  };
  const startFrameId = window.requestAnimationFrame(startTurn);

  animation.onfinish = () => {
    window.cancelAnimationFrame(startFrameId);
    readerChapterTurnAnimations.delete(readerElement);
    contentContainerElement.style.visibility = previousVisibility;
    overlayElement.remove();
  };
  animation.oncancel = animation.onfinish;
  readerChapterTurnAnimations.set(readerElement, animation);
  return true;
}

function createReaderPageTurnTransition(
  readerElement: HTMLDivElement,
  currentPageIndex: number,
  targetPageIndex: number,
): ReaderPageTurnTransition | null {
  const contentContainerElement = readerElement.querySelector<HTMLElement>('.reader-content-container');

  if (!contentContainerElement) {
    return null;
  }

  const currentOffset = getReaderPageOffset(readerElement);
  const targetOffset = getReaderPageOffsetForIndex(readerElement, targetPageIndex);
  const contentRect = contentContainerElement.getBoundingClientRect();
  const baseContentLeft = contentRect.left + currentOffset;
  const overlayElement = document.createElement('div');
  const trackElement = document.createElement('div');

  overlayElement.className = 'reader-page-turn-overlay';
  trackElement.className = 'reader-page-turn-track';
  trackElement.appendChild(createReaderPageTurnSurface(
    contentContainerElement,
    contentRect,
    baseContentLeft,
    currentOffset,
    0,
  ));
  trackElement.appendChild(createReaderPageTurnSurface(
    contentContainerElement,
    contentRect,
    baseContentLeft,
    targetOffset,
    getReaderPageTurnSurfaceOffset(readerElement, currentPageIndex, targetPageIndex),
  ));
  overlayElement.appendChild(trackElement);
  readerElement.appendChild(overlayElement);

  const previousVisibility = contentContainerElement.style.visibility;
  contentContainerElement.style.visibility = 'hidden';

  return {
    animation: null,
    contentContainerElement,
    currentPageIndex,
    currentOffset,
    isCleanedUp: false,
    overlayElement,
    previousVisibility,
    readerElement,
    targetOffset,
    targetPageIndex,
    trackElement,
  };
}

function createReaderPageTurnSurface(
  contentContainerElement: HTMLElement,
  contentRect: DOMRect,
  baseContentLeft: number,
  pageOffset: number,
  surfaceOffset: number,
) {
  const surfaceElement = document.createElement('div');
  const cloneElement = contentContainerElement.cloneNode(true) as HTMLElement;

  surfaceElement.className = 'reader-page-turn-surface';
  surfaceElement.style.transform = `translate3d(${surfaceOffset}px, 0, 0)`;
  cloneElement.classList.add('reader-page-turn-page-clone');
  cloneElement.style.left = `${baseContentLeft - pageOffset}px`;
  cloneElement.style.top = `${contentRect.top}px`;
  cloneElement.style.width = `${contentRect.width}px`;
  cloneElement.style.height = `${contentRect.height}px`;
  surfaceElement.appendChild(cloneElement);
  return surfaceElement;
}

function setReaderPageTurnTrackOffset(
  readerElement: HTMLDivElement,
  transition: ReaderPageTurnTransition,
  offsetPx: number,
) {
  const viewportWidth = Math.max(readerElement.clientWidth, 1);
  const clampedOffset = Math.min(Math.max(offsetPx, -viewportWidth), viewportWidth);
  transition.trackElement.style.transform = `translate3d(${clampedOffset}px, 0, 0)`;
}

function animateReaderPageTurnTransition(
  transition: ReaderPageTurnTransition,
  offsetPx: number,
  shouldCommit: boolean,
) {
  transition.animation?.cancel();
  transition.animation = transition.trackElement.animate([
    {transform: transition.trackElement.style.transform || 'translate3d(0, 0, 0)'},
    {transform: `translate3d(${offsetPx}px, 0, 0)`},
  ], {
    duration: readerPageTurnSlideDurationMs,
    easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
  });

  transition.animation.onfinish = () => {
    if (shouldCommit) {
      transition.readerElement.scrollLeft = transition.targetOffset;
    } else {
      transition.readerElement.scrollLeft = transition.currentOffset;
    }

    cleanupReaderPageTurnTransition(transition, true);
  };
}

function cleanupReaderPageTurnTransition(
  transition: ReaderPageTurnTransition,
  shouldFlushSettledCallbacks: boolean,
) {
  if (transition.isCleanedUp) {
    return;
  }

  transition.isCleanedUp = true;
  transition.animation?.cancel();
  transition.animation = null;
  readerPageTurnAnimations.delete(transition.readerElement);
  transition.contentContainerElement.style.visibility = transition.previousVisibility;
  transition.overlayElement.remove();

  if (shouldFlushSettledCallbacks) {
    flushReaderPageTurnSettledCallbacks(transition.readerElement);
  }
}

function getReaderPageTurnSurfaceOffset(
  readerElement: HTMLDivElement,
  currentPageIndex: number,
  targetPageIndex: number,
) {
  return targetPageIndex > currentPageIndex
    ? Math.max(readerElement.clientWidth, 1)
    : -Math.max(readerElement.clientWidth, 1);
}

function getReaderPageTurnSettleOffset(
  readerElement: HTMLDivElement,
  transition: ReaderPageTurnTransition,
) {
  return transition.targetPageIndex > transition.currentPageIndex
    ? -Math.max(readerElement.clientWidth, 1)
    : Math.max(readerElement.clientWidth, 1);
}
