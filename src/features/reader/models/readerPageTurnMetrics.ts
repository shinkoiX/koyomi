const readerPageTurnOffsetTolerancePx = 1;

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

export function getReaderPageOffset(readerElement: HTMLDivElement) {
  return Math.max(readerElement.scrollLeft, 0);
}

export function getReaderPageMaxOffset(readerElement: HTMLDivElement) {
  return getReaderPageAlignedMaxOffset(readerElement);
}

export function clampReaderPageIndex(readerElement: HTMLDivElement, pageIndex: number) {
  return Math.min(Math.max(pageIndex, 0), getReaderPageCount(readerElement) - 1);
}

export function getReaderPageOffsetForIndex(readerElement: HTMLDivElement, pageIndex: number) {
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

function clampUnitInterval(value: number) {
  if (!Number.isFinite(value)) {
    return 0;
  }

  return Math.min(Math.max(value, 0), 1);
}
