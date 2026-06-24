import type {ReaderAppearanceSettings} from '@/features/reader/config/appearanceSettings';

export type ReaderScrollAxis = 'horizontal' | 'vertical';

type HorizontalScrollModel = 'negative' | 'positive-ascending' | 'positive-descending';

const horizontalScrollModelByElement = new WeakMap<HTMLDivElement, HorizontalScrollModel>();

export function getReaderScrollAxis(settings: ReaderAppearanceSettings): ReaderScrollAxis {
  return settings.readingDirection === 'vertical' && settings.readingMode === 'scroll' ? 'horizontal' : 'vertical';
}

export function isVerticalScrollReader(settings: ReaderAppearanceSettings) {
  return getReaderScrollAxis(settings) === 'horizontal';
}

export function isHorizontalPageTurnReader(settings: ReaderAppearanceSettings) {
  return settings.readingDirection === 'horizontal' && settings.readingMode === 'pageTurn';
}

export function isVerticalPageTurnReader(settings: ReaderAppearanceSettings) {
  return settings.readingDirection === 'vertical' && settings.readingMode === 'pageTurn';
}

export function getReaderScrollOffset(readerElement: HTMLDivElement, axis: ReaderScrollAxis) {
  if (axis === 'horizontal') {
    return getHorizontalReaderScrollOffset(readerElement);
  }

  return readerElement.scrollTop;
}

export function getReaderMaxScrollOffset(readerElement: HTMLDivElement, axis: ReaderScrollAxis) {
  return axis === 'horizontal'
    ? Math.max(readerElement.scrollWidth - readerElement.clientWidth, 0)
    : Math.max(readerElement.scrollHeight - readerElement.clientHeight, 0);
}

export function scrollReaderToStart(readerElement: HTMLDivElement, axis: ReaderScrollAxis, behavior?: ScrollBehavior) {
  if (axis === 'horizontal') {
    scrollHorizontalReaderToOffset(readerElement, 0, behavior);
    return;
  }

  readerElement.scrollTo({behavior, top: 0});
}

export function scrollReaderToEnd(readerElement: HTMLDivElement, axis: ReaderScrollAxis, behavior?: ScrollBehavior) {
  if (axis === 'horizontal') {
    scrollHorizontalReaderToEnd(readerElement, behavior);
    return;
  }

  readerElement.scrollTo({
    behavior,
    top: getReaderMaxScrollOffset(readerElement, axis),
  });
}

export function scrollReaderToOffset(
  readerElement: HTMLDivElement,
  axis: ReaderScrollAxis,
  offset: number,
  behavior?: ScrollBehavior,
) {
  if (axis === 'horizontal') {
    scrollHorizontalReaderToOffset(readerElement, offset, behavior);
    return;
  }

  readerElement.scrollTo({behavior, top: Math.max(offset, 0)});
}

export function shiftHorizontalReaderScroll(readerElement: HTMLDivElement, delta: number) {
  scrollHorizontalReaderToOffset(readerElement, getHorizontalReaderScrollOffset(readerElement) + delta);
}

function scrollHorizontalReaderToEnd(readerElement: HTMLDivElement, behavior?: ScrollBehavior) {
  scrollHorizontalReaderToOffset(readerElement, getReaderMaxScrollOffset(readerElement, 'horizontal'), behavior);
}

function getHorizontalReaderScrollOffset(readerElement: HTMLDivElement) {
  const maxScrollOffset = getReaderMaxScrollOffset(readerElement, 'horizontal');
  const scrollModel = getHorizontalReaderScrollModel(readerElement);

  if (scrollModel === 'positive-descending') {
    return Math.max(maxScrollOffset - readerElement.scrollLeft, 0);
  }

  return Math.abs(readerElement.scrollLeft);
}

function scrollHorizontalReaderToOffset(
  readerElement: HTMLDivElement,
  offset: number,
  behavior?: ScrollBehavior,
) {
  const maxScrollOffset = getReaderMaxScrollOffset(readerElement, 'horizontal');
  const nextOffset = Math.min(Math.max(offset, 0), maxScrollOffset);
  const scrollModel = getHorizontalReaderScrollModel(readerElement);

  if (scrollModel === 'positive-descending') {
    readerElement.scrollTo({behavior, left: maxScrollOffset - nextOffset});
    return;
  }

  readerElement.scrollTo({behavior, left: -nextOffset});

  if (scrollModel === 'positive-ascending' && nextOffset > 0 && Math.abs(readerElement.scrollLeft) < 1) {
    readerElement.scrollTo({behavior, left: nextOffset});
  }
}

function getHorizontalReaderScrollModel(readerElement: HTMLDivElement): HorizontalScrollModel {
  const cachedScrollModel = horizontalScrollModelByElement.get(readerElement);

  if (cachedScrollModel) {
    return cachedScrollModel;
  }

  if (readerElement.scrollLeft > 0) {
    horizontalScrollModelByElement.set(readerElement, 'positive-descending');
    return 'positive-descending';
  }

  const initialScrollLeft = readerElement.scrollLeft;
  readerElement.scrollLeft = -1;

  if (readerElement.scrollLeft < 0) {
    readerElement.scrollLeft = initialScrollLeft;
    horizontalScrollModelByElement.set(readerElement, 'negative');
    return 'negative';
  }

  readerElement.scrollLeft = initialScrollLeft;
  horizontalScrollModelByElement.set(readerElement, 'positive-ascending');
  return 'positive-ascending';
}
