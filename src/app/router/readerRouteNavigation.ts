import {
  readerVerticalPageTurnMode,
  type ReaderProgressMode,
} from '@/features/reader/models/readingProgress';
import {readerPageTurnMode} from '@/features/reader/models/readerPageTurn';
import {
  getReaderScrollOffset,
  scrollReaderToEnd,
  scrollReaderToOffset,
  type ReaderScrollAxis,
} from '@/features/reader/models/readerScrollAxis';

export function scrollToReaderFragment(
  readerElement: HTMLDivElement,
  fragmentId: string,
  progressMode: ReaderProgressMode,
) {
  if (progressMode === readerPageTurnMode) {
    readerElement.dataset.readerHorizontalTargetFragment = fragmentId;
    readerElement.dispatchEvent(new CustomEvent('reader-horizontal-page-fragment'));
    return;
  }

  if (progressMode === readerVerticalPageTurnMode) {
    readerElement.dataset.readerVerticalTargetFragment = fragmentId;
    readerElement.dispatchEvent(new CustomEvent('reader-vertical-page-fragment'));
    return;
  }

  const targetElement = readerElement.querySelector<HTMLElement>(
    `#${escapeCssIdentifier(fragmentId)}`,
  );

  if (!targetElement) {
    return;
  }

  const readerRect = readerElement.getBoundingClientRect();
  const targetRect = targetElement.getBoundingClientRect();

  if (progressMode === 'horizontal') {
    scrollReaderToOffset(
      readerElement,
      progressMode,
      getReaderScrollOffset(readerElement, progressMode) + (readerRect.right - targetRect.right) - 24,
      'smooth',
    );
    return;
  }

  const nextTop = readerElement.scrollTop + (targetRect.top - readerRect.top) - 24;

  readerElement.scrollTo({
    top: Math.max(nextTop, 0),
    behavior: 'smooth',
  });
}

export function getReaderNavigationOffset(readerElement: HTMLDivElement, progressMode: ReaderProgressMode) {
  if (progressMode === readerPageTurnMode) {
    return Number(readerElement.dataset.readerHorizontalPageIndex ?? 0);
  }

  if (progressMode === readerVerticalPageTurnMode) {
    return Number(readerElement.dataset.readerVerticalPageIndex ?? 0);
  }

  return getReaderScrollOffset(readerElement, progressMode);
}

export function scrollReaderToEndAfterImagesSettle(
  readerElement: HTMLDivElement,
  scrollAxis: ReaderScrollAxis,
  onComplete: () => void,
) {
  let isCancelled = false;
  let animationFrameId: number | null = null;
  let lastScrollHeight = -1;
  let stableFrameCount = 0;
  const requiredStableFrameCount = 3;

  const scrollToEnd = () => scrollReaderToEnd(readerElement, scrollAxis);
  const getImages = () => Array.from(readerElement.querySelectorAll('img')) as HTMLImageElement[];
  const hasIncompleteImages = () => getImages().some((imageElement) => !imageElement.complete);
  const complete = () => {
    if (isCancelled) {
      return;
    }

    isCancelled = true;
    scrollToEnd();
    onComplete();
  };
  const scheduleNextFrame = () => {
    animationFrameId = requestAnimationFrame(checkSettled);
  };
  const checkSettled = () => {
    if (isCancelled) {
      return;
    }

    scrollToEnd();

    const currentScrollHeight = scrollAxis === 'horizontal' ? readerElement.scrollWidth : readerElement.scrollHeight;

    if (currentScrollHeight === lastScrollHeight && !hasIncompleteImages()) {
      stableFrameCount += 1;
    } else {
      stableFrameCount = 0;
      lastScrollHeight = currentScrollHeight;
    }

    if (stableFrameCount >= requiredStableFrameCount) {
      complete();
      return;
    }

    scheduleNextFrame();
  };

  scheduleNextFrame();

  const fallbackTimeoutId = window.setTimeout(() => {
    complete();
  }, 1500);

  return () => {
    isCancelled = true;
    window.clearTimeout(fallbackTimeoutId);

    if (animationFrameId !== null) {
      cancelAnimationFrame(animationFrameId);
    }
  };
}

function escapeCssIdentifier(value: string) {
  return value.replace(/[^a-zA-Z0-9_-]/g, (character) => `\\${character}`);
}
