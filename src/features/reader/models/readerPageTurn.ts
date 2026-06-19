import {
  animateReaderPageTurn,
  cancelReaderPageTurnAnimation,
  flushReaderPageTurnSettledCallbacks,
  isReaderPageTurnAnimating,
} from './readerPageTurnAnimation';
import {
  clampReaderPageIndex,
  getReaderCurrentPageIndex,
  getReaderPageCount,
  getReaderPageOffsetForIndex,
} from './readerPageTurnMetrics';

export const readerPageTurnMode = 'horizontalPageTurn' as const;

export type ReaderPageTurnMode = typeof readerPageTurnMode;

export {
  cancelReaderPageTurnDrag,
  dragReaderPageTurn,
  isReaderPageTurnAnimating,
  isReaderPageTurnTransitioning,
  runAfterReaderPageTurnSettled,
  settleReaderPageTurnDrag,
  turnReaderPageToAdjacentChapter,
} from './readerPageTurnAnimation';

export {
  getReaderCurrentPageIndex,
  getReaderPageCount,
  getReaderPageMaxOffset,
  getReaderPageOffset,
  getReaderPageProgress,
  getReaderPageWidth,
  isReaderAtFirstPage,
  isReaderAtLastPage,
} from './readerPageTurnMetrics';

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
) {
  if (isReaderPageTurnAnimating(readerElement)) {
    return false;
  }

  if (behavior === 'smooth') {
    const nextPageIndex = clampReaderPageIndex(readerElement, pageIndex);
    const targetOffset = getReaderPageOffsetForIndex(readerElement, nextPageIndex);
    animateReaderPageTurn(readerElement, nextPageIndex, targetOffset);
    return true;
  }

  const nextPageIndex = clampReaderPageIndex(readerElement, pageIndex);
  readerElement.scrollLeft = getReaderPageOffsetForIndex(readerElement, nextPageIndex);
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
