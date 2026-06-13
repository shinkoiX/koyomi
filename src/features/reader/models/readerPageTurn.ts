export const readerPageTurnMode = 'horizontalPageTurn' as const;

export type ReaderPageTurnMode = typeof readerPageTurnMode;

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
  scrollReaderToPage(readerElement, getReaderCurrentPageIndex(readerElement) - 1, behavior);
}

export function scrollReaderToNextPage(readerElement: HTMLDivElement, behavior?: ScrollBehavior) {
  scrollReaderToPage(readerElement, getReaderCurrentPageIndex(readerElement) + 1, behavior);
}

export function scrollReaderToPage(
  readerElement: HTMLDivElement,
  pageIndex: number,
  _behavior?: ScrollBehavior,
) {
  const nextPageIndex = clampReaderPageIndex(readerElement, pageIndex);

  readerElement.scrollLeft = nextPageIndex * getReaderPageWidth(readerElement);
}

export function scrollReaderPageTurnToStart(readerElement: HTMLDivElement, _behavior?: ScrollBehavior) {
  readerElement.scrollLeft = 0;
}

export function scrollReaderPageTurnToEnd(readerElement: HTMLDivElement, behavior?: ScrollBehavior) {
  scrollReaderToPage(readerElement, getReaderPageCount(readerElement) - 1, behavior);
}

export function snapReaderToCurrentPage(readerElement: HTMLDivElement, behavior?: ScrollBehavior) {
  scrollReaderToPage(readerElement, getReaderCurrentPageIndex(readerElement), behavior);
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

function clampUnitInterval(value: number) {
  if (!Number.isFinite(value)) {
    return 0;
  }

  return Math.min(Math.max(value, 0), 1);
}
