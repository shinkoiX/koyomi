import type {ReaderScrollAxis} from '@/features/reader/models/readerScrollAxis';
import {messages} from '@/i18n';

export const CHAPTER_PULL_TRIGGER_PX = 48;
export const CHAPTER_PULL_INDICATOR_WIDTH_PX = 208;
export const CHAPTER_PULL_INDICATOR_HEIGHT_PX = 88;

type PullDirection = 'next' | 'previous';

export interface ReaderPullUiState {
  animate: boolean;
  canNavigate: boolean;
  direction: PullDirection | null;
  distance: number;
  isReady: boolean;
}

export function getPullIndicatorHiddenOffset(axis: ReaderScrollAxis, direction: PullDirection) {
  const size = axis === 'horizontal' ? CHAPTER_PULL_INDICATOR_WIDTH_PX : CHAPTER_PULL_INDICATOR_HEIGHT_PX;
  const sign = (axis === 'horizontal') === (direction === 'previous') ? 1 : -1;
  return sign * size;
}

export function applyReaderPullPresentation(
  axis: ReaderScrollAxis,
  state: ReaderPullUiState,
  previousIndicator: HTMLDivElement,
  nextIndicator: HTMLDivElement,
  content: HTMLDivElement,
  hasNextBook = false,
  hasPreviousBook = false,
) {
  const {animate, canNavigate, direction, distance, isReady} = state;
  const offsetDistance = Math.min(distance, CHAPTER_PULL_TRIGGER_PX);
  const fraction = offsetDistance / CHAPTER_PULL_TRIGGER_PX;
  const transitionDuration = animate ? '160ms' : '0ms';
  const transformAxis = axis === 'horizontal' ? 'X' : 'Y';

  content.style.transition = animate ? 'transform 160ms cubic-bezier(0.22, 1, 0.36, 1)' : 'none';
  const contentSign = (axis === 'horizontal' ? direction === 'next' : direction === 'previous') ? 1 : -1;
  const contentDistance = axis === 'horizontal' ? CHAPTER_PULL_INDICATOR_WIDTH_PX * fraction : offsetDistance;
  content.style.transform = `translate${transformAxis}(${direction ? contentSign * contentDistance : 0}px)`;

  for (const [indicatorDirection, indicator] of [
    ['previous', previousIndicator],
    ['next', nextIndicator],
  ] as const) {
    const isActive = direction === indicatorDirection;
    const progress = isActive && canNavigate ? fraction : 0;
    const hiddenOffset = getPullIndicatorHiddenOffset(axis, indicatorDirection);
    const label = hasNextBook && indicatorDirection === 'next'
      ? messages.reader.nextBook
      : hasPreviousBook && indicatorDirection === 'previous'
        ? messages.reader.previousBook
        : getPullIndicatorLabel(indicatorDirection, isActive && isReady, canNavigate);
    indicator.style.transitionDuration = transitionDuration;
    const offset = isActive
      ? hiddenOffset * (1 - fraction)
      : hiddenOffset;
    indicator.style.transform = `translate${transformAxis}(${offset}px)`;
    indicator.style.setProperty('--reader-pull-offset', String(100 * (1 - progress)));
    indicator.style.setProperty('--reader-pull-scale', String(1 + progress * 0.1));
    indicator.dataset.ready = String(isActive && isReady);
    indicator.dataset.boundary = String(isActive && !canNavigate);
    indicator.setAttribute('aria-hidden', String(!isActive || distance === 0));
    indicator.setAttribute('aria-label', label);
    indicator.querySelector<HTMLSpanElement>('.reader-pull-label')!.textContent = label;
  }
}

export function getPullIndicatorLabel(direction: PullDirection, isReady: boolean, canNavigate: boolean) {
  if (!canNavigate) {
    return direction === 'previous' ? messages.reader.pull.firstChapter : messages.reader.pull.lastChapter;
  }

  if (direction === 'previous') {
    return isReady ? messages.reader.pull.releasePrevious : messages.reader.pull.pullPrevious;
  }

  return isReady ? messages.reader.pull.releaseNext : messages.reader.pull.pullNext;
}
