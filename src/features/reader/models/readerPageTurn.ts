export const readerPageTurnMode = 'horizontalPageTurn' as const;

export type ReaderPageTurnMode = typeof readerPageTurnMode;

const readerPageTurnAnimations = new WeakMap<HTMLDivElement, {frameId: number}>();
const readerPageTurnSettledCallbacks = new WeakMap<HTMLDivElement, Set<() => void>>();
const readerChapterTurnAnimations = new WeakMap<HTMLDivElement, Animation>();
const readerPageTurnSpringStiffness = 280;
const readerPageTurnSpringDamping = 28;
const readerPageTurnSpringRestDistancePx = 0.5;
const readerPageTurnSpringRestVelocityPxPerSecond = 16;
const readerPageTurnSpringMaxFrameDeltaSeconds = 0.033;
const readerPageTurnSpringMaxDurationMs = 700;
const readerPageTurnSpringMaxInitialVelocityPxPerSecond = 2400;
const readerPageTurnOffsetTolerancePx = 1;
const readerChapterTurnDurationMs = 360;

interface ReaderPageTurnAnimationOptions {
  minVelocityPxPerMs?: number;
}

export function getReaderPageWidth(readerElement: HTMLDivElement) {
  const contentElement = readerElement.querySelector<HTMLElement>('.reader-content');

  if (!contentElement) {
    return Math.max(readerElement.clientWidth, 1);
  }

  const contentStyle = window.getComputedStyle(contentElement);
  const columnWidth = Number.parseFloat(contentStyle.columnWidth);
  const columnGap = Number.parseFloat(contentStyle.columnGap);
  const measuredPageWidth = columnWidth + (Number.isFinite(columnGap) ? columnGap : 0);

  return Number.isFinite(measuredPageWidth) && measuredPageWidth > 0
    ? measuredPageWidth
    : Math.max(readerElement.clientWidth, 1);
}

export function getReaderPageCount(readerElement: HTMLDivElement) {
  const maxOffset = getReaderPageAlignedMaxOffset(readerElement);

  if (maxOffset <= 0) {
    return 1;
  }

  return getReaderPageCountFromMetrics(maxOffset, getReaderPageWidth(readerElement));
}

export function getReaderCurrentPageIndex(readerElement: HTMLDivElement) {
  const pageWidth = getReaderPageWidth(readerElement);
  const maxOffset = getReaderPageAlignedMaxOffset(readerElement);
  const pageCount = getReaderPageCountFromMetrics(maxOffset, pageWidth);

  return getReaderPageIndexFromMetrics(getReaderPageOffset(readerElement), maxOffset, pageWidth, pageCount);
}

export function getReaderPageProgress(readerElement: HTMLDivElement) {
  const maxOffset = getReaderPageMaxOffset(readerElement);

  if (maxOffset <= 0) {
    return 0;
  }

  return clampUnitInterval(getReaderPageOffset(readerElement) / maxOffset);
}

export function isReaderAtFirstPage(readerElement: HTMLDivElement) {
  return getReaderCurrentPageIndex(readerElement) <= 0;
}

export function isReaderAtLastPage(readerElement: HTMLDivElement) {
  return getReaderCurrentPageIndex(readerElement) >= getReaderPageCount(readerElement) - 1;
}

export function scrollReaderToPreviousPage(readerElement: HTMLDivElement, behavior?: ScrollBehavior) {
  return scrollReaderToPage(readerElement, getReaderCurrentPageIndex(readerElement) - 1, behavior);
}

export function scrollReaderToNextPage(readerElement: HTMLDivElement, behavior?: ScrollBehavior) {
  return scrollReaderToPage(readerElement, getReaderCurrentPageIndex(readerElement) + 1, behavior);
}

export function scrollReaderToPage(
  readerElement: HTMLDivElement,
  pageIndex: number,
  behavior?: ScrollBehavior,
  animationOptions?: ReaderPageTurnAnimationOptions,
) {
  if (isReaderPageTurnAnimating(readerElement)) {
    return false;
  }

  const nextPageIndex = clampReaderPageIndex(readerElement, pageIndex);
  const targetOffset = getReaderPageOffsetForIndex(readerElement, nextPageIndex);

  if (behavior === 'smooth') {
    animateReaderPageTurn(readerElement, targetOffset, animationOptions);
    return true;
  }

  readerElement.scrollLeft = targetOffset;
  return true;
}

export function scrollReaderPageTurnToStart(readerElement: HTMLDivElement, _behavior?: ScrollBehavior) {
  cancelReaderPageTurnAnimation(readerElement, false);
  readerElement.scrollLeft = 0;
  flushReaderPageTurnSettledCallbacks(readerElement);
}

export function scrollReaderPageTurnToEnd(readerElement: HTMLDivElement, behavior?: ScrollBehavior) {
  scrollReaderToPage(readerElement, getReaderPageCount(readerElement) - 1, behavior);
}

export function snapReaderToCurrentPage(readerElement: HTMLDivElement, behavior?: ScrollBehavior) {
  scrollReaderToPage(readerElement, getReaderCurrentPageIndex(readerElement), behavior);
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

export function getReaderPageOffset(readerElement: HTMLDivElement) {
  return Math.max(readerElement.scrollLeft, 0);
}

export function getReaderPageMaxOffset(readerElement: HTMLDivElement) {
  return getReaderPageAlignedMaxOffset(readerElement);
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

function clampReaderPageIndex(readerElement: HTMLDivElement, pageIndex: number) {
  return Math.min(Math.max(pageIndex, 0), getReaderPageCount(readerElement) - 1);
}

function getReaderPageOffsetForIndex(readerElement: HTMLDivElement, pageIndex: number) {
  return pageIndex * getReaderPageWidth(readerElement);
}

function getReaderPageContentMaxOffset(readerElement: HTMLDivElement, pageWidth: number) {
  return Math.max(getReaderPageVisualMaxOffset(readerElement) - pageWidth, 0);
}

function getReaderPageAlignedMaxOffset(readerElement: HTMLDivElement) {
  const pageWidth = getReaderPageWidth(readerElement);
  const contentMaxOffset = getReaderPageContentMaxOffset(readerElement, pageWidth);

  if (contentMaxOffset <= 0) {
    return 0;
  }

  return Math.ceil((contentMaxOffset - readerPageTurnOffsetTolerancePx) / pageWidth) * pageWidth;
}

function getReaderPageVisualMaxOffset(readerElement: HTMLDivElement) {
  return Math.max(readerElement.scrollWidth - readerElement.clientWidth, 0);
}

function getReaderPageCountFromMetrics(maxOffset: number, pageWidth: number) {
  if (maxOffset <= 0) {
    return 1;
  }

  const fullPageOffsetCount = Math.floor(maxOffset / pageWidth);
  const remainingOffset = maxOffset - fullPageOffsetCount * pageWidth;

  return remainingOffset <= readerPageTurnOffsetTolerancePx
    ? fullPageOffsetCount + 1
    : fullPageOffsetCount + 2;
}

function getReaderPageIndexFromMetrics(
  offset: number,
  maxOffset: number,
  pageWidth: number,
  pageCount: number,
) {
  if (maxOffset <= 0 || offset <= readerPageTurnOffsetTolerancePx) {
    return 0;
  }

  if (offset >= maxOffset - readerPageTurnOffsetTolerancePx) {
    return pageCount - 1;
  }

  return Math.min(Math.round(offset / pageWidth), pageCount - 1);
}

function animateReaderPageTurn(
  readerElement: HTMLDivElement,
  targetOffset: number,
  animationOptions?: ReaderPageTurnAnimationOptions,
) {
  const startOffset = getReaderPageOffset(readerElement);
  const distance = targetOffset - startOffset;

  if (Math.abs(distance) < 1) {
    readerElement.scrollLeft = targetOffset;
    return;
  }

  const startedAt = window.performance.now();
  let lastFrameTime = startedAt;
  let position = startOffset;
  let velocity = getReaderPageTurnInitialVelocityPxPerSecond(distance, animationOptions?.minVelocityPxPerMs);

  const step = (currentTime: number) => {
    const animation = readerPageTurnAnimations.get(readerElement);

    if (!animation) {
      return;
    }

    const elapsedMs = currentTime - startedAt;
    const deltaSeconds = Math.min(
      Math.max((currentTime - lastFrameTime) / 1000, 0),
      readerPageTurnSpringMaxFrameDeltaSeconds,
    );
    lastFrameTime = currentTime;

    const springForce = -readerPageTurnSpringStiffness * (position - targetOffset);
    const dampingForce = -readerPageTurnSpringDamping * velocity;
    velocity += (springForce + dampingForce) * deltaSeconds;
    position += velocity * deltaSeconds;
    readerElement.scrollLeft = position;

    if (
      elapsedMs >= readerPageTurnSpringMaxDurationMs ||
      (
        Math.abs(targetOffset - position) <= readerPageTurnSpringRestDistancePx &&
        Math.abs(velocity) <= readerPageTurnSpringRestVelocityPxPerSecond
      )
    ) {
      readerElement.scrollLeft = targetOffset;
      readerPageTurnAnimations.delete(readerElement);
      flushReaderPageTurnSettledCallbacks(readerElement);
      return;
    }

    animation.frameId = window.requestAnimationFrame(step);
  };

  const frameId = window.requestAnimationFrame(step);
  readerPageTurnAnimations.set(readerElement, {frameId});
}

function cancelReaderPageTurnAnimation(readerElement: HTMLDivElement, flushSettledCallbacks = true) {
  const animation = readerPageTurnAnimations.get(readerElement);

  if (!animation) {
    return;
  }

  window.cancelAnimationFrame(animation.frameId);
  readerPageTurnAnimations.delete(readerElement);

  if (flushSettledCallbacks) {
    flushReaderPageTurnSettledCallbacks(readerElement);
  }
}

function flushReaderPageTurnSettledCallbacks(readerElement: HTMLDivElement) {
  const callbacks = readerPageTurnSettledCallbacks.get(readerElement);

  if (!callbacks) {
    return;
  }

  readerPageTurnSettledCallbacks.delete(readerElement);

  for (const callback of callbacks) {
    callback();
  }
}

function getReaderPageTurnInitialVelocityPxPerSecond(distance: number, minVelocityPxPerMs?: number) {
  if (!minVelocityPxPerMs || minVelocityPxPerMs <= 0) {
    return 0;
  }

  return Math.sign(distance) * Math.min(
    minVelocityPxPerMs * 1000,
    readerPageTurnSpringMaxInitialVelocityPxPerSecond,
  );
}

function clampUnitInterval(value: number) {
  if (!Number.isFinite(value)) {
    return 0;
  }

  return Math.min(Math.max(value, 0), 1);
}
