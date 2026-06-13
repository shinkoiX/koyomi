export const readerPageTurnMode = 'horizontalPageTurn' as const;

export type ReaderPageTurnMode = typeof readerPageTurnMode;

const readerPageTurnAnimations = new WeakMap<HTMLDivElement, {frameId: number}>();
const readerPageTurnDefaultAnimationDurationMs = 240;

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
  const maxOffset = getReaderPageMaxOffset(readerElement);

  if (maxOffset <= 0) {
    return 1;
  }

  return Math.floor(maxOffset / getReaderPageWidth(readerElement)) + 1;
}

export function getReaderCurrentPageIndex(readerElement: HTMLDivElement) {
  return clampReaderPageIndex(
    readerElement,
    Math.round(getReaderPageOffset(readerElement) / getReaderPageWidth(readerElement)),
  );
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
  const targetOffset = nextPageIndex * getReaderPageWidth(readerElement);

  if (behavior === 'smooth') {
    animateReaderPageTurn(readerElement, targetOffset, animationOptions);
    return true;
  }

  readerElement.scrollLeft = targetOffset;
  return true;
}

export function scrollReaderPageTurnToStart(readerElement: HTMLDivElement, _behavior?: ScrollBehavior) {
  cancelReaderPageTurnAnimation(readerElement);
  readerElement.scrollLeft = 0;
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

export function getReaderPageOffset(readerElement: HTMLDivElement) {
  return Math.max(readerElement.scrollLeft, 0);
}

export function getReaderPageMaxOffset(readerElement: HTMLDivElement) {
  return Math.max(readerElement.scrollWidth - readerElement.clientWidth, 0);
}

function clampReaderPageIndex(readerElement: HTMLDivElement, pageIndex: number) {
  return Math.min(Math.max(pageIndex, 0), getReaderPageCount(readerElement) - 1);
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
  const animationDurationMs = getReaderPageTurnAnimationDurationMs(distance, animationOptions?.minVelocityPxPerMs);
  const easing = animationOptions?.minVelocityPxPerMs ? easeOutCubic : easeInOutCubic;

  const step = (currentTime: number) => {
    const animation = readerPageTurnAnimations.get(readerElement);

    if (!animation) {
      return;
    }

    const progress = clampUnitInterval((currentTime - startedAt) / animationDurationMs);
    const easedProgress = easing(progress);
    readerElement.scrollLeft = startOffset + distance * easedProgress;

    if (progress >= 1) {
      readerElement.scrollLeft = targetOffset;
      readerPageTurnAnimations.delete(readerElement);
      return;
    }

    animation.frameId = window.requestAnimationFrame(step);
  };

  const frameId = window.requestAnimationFrame(step);
  readerPageTurnAnimations.set(readerElement, {frameId});
}

function cancelReaderPageTurnAnimation(readerElement: HTMLDivElement) {
  const animation = readerPageTurnAnimations.get(readerElement);

  if (!animation) {
    return;
  }

  window.cancelAnimationFrame(animation.frameId);
  readerPageTurnAnimations.delete(readerElement);
}

function easeInOutCubic(value: number) {
  if (value < 0.5) {
    return 4 * value ** 3;
  }

  return 1 - (-2 * value + 2) ** 3 / 2;
}

function easeOutCubic(value: number) {
  return 1 - (1 - value) ** 3;
}

function getReaderPageTurnAnimationDurationMs(distance: number, minVelocityPxPerMs?: number) {
  if (!minVelocityPxPerMs || minVelocityPxPerMs <= 0) {
    return readerPageTurnDefaultAnimationDurationMs;
  }

  const minimumVelocityDurationMs = Math.abs(distance) * 3 / minVelocityPxPerMs;
  return Math.min(readerPageTurnDefaultAnimationDurationMs, Math.max(minimumVelocityDurationMs, 80));
}

function clampUnitInterval(value: number) {
  if (!Number.isFinite(value)) {
    return 0;
  }

  return Math.min(Math.max(value, 0), 1);
}
