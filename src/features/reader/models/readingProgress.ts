import type {ReaderBookPayload, UpdateReadingProgressRequest} from '@/features/library/models/types';
import {
  getReaderPageProgress,
  getReaderPageCount,
  getReaderPageMaxOffset,
  getReaderPageWidth,
  scrollReaderToPage,
  type ReaderPageTurnMode,
  readerPageTurnMode,
} from './readerPageTurn';
import {
  getReaderMaxScrollOffset,
  getReaderScrollOffset,
  scrollReaderToOffset,
  type ReaderScrollAxis,
} from './readerScrollAxis';

const readerParagraphSelector = '[data-reader-paragraph-index]';
export type ReaderProgressMode = ReaderScrollAxis | ReaderPageTurnMode;

export function captureReaderProgress(
  readerElement: HTMLDivElement | null,
  readerData: ReaderBookPayload | null,
  progressMode: ReaderProgressMode,
): UpdateReadingProgressRequest | null {
  if (!readerElement || !readerData) {
    return null;
  }

  const activeChapterIndex = readerData.chapters.findIndex((chapter) => chapter.id === readerData.selectedChapterId);

  if (activeChapterIndex < 0) {
    return null;
  }

  const isPageTurn = progressMode === readerPageTurnMode;
  const paragraphPosition = isPageTurn ? null : getCurrentReaderParagraphPosition(readerElement, progressMode);
  const chapterProgress = isPageTurn
    ? getReaderPageProgress(readerElement)
    : getReaderScrollProgress(readerElement, progressMode);

  return {
    bookProgress: readerData.chapters.length > 0
      ? (activeChapterIndex + chapterProgress) / readerData.chapters.length
      : chapterProgress,
    chapterId: readerData.selectedChapterId,
    chapterProgress,
    chapterTitle: readerData.selectedChapterTitle,
    paragraphIndex: paragraphPosition?.paragraphIndex ?? 0,
    paragraphOffsetPx: paragraphPosition?.paragraphOffsetPx ?? 0,
  };
}

export function restoreReaderProgress(
  readerElement: HTMLDivElement,
  input: {
    paragraphIndex: number;
    paragraphOffsetPx: number;
    chapterProgress: number;
  },
  progressMode: ReaderProgressMode,
) {
  if (progressMode === readerPageTurnMode) {
    const chapterProgress = clampUnitInterval(input.chapterProgress);
    const pageCount = getReaderPageCount(readerElement);
    const pageIndex = chapterProgress >= 1
      ? pageCount - 1
      : Math.round(getReaderPageMaxOffset(readerElement) * chapterProgress / getReaderPageWidth(readerElement));

    scrollReaderToPage(
      readerElement,
      pageIndex,
    );
    return;
  }

  const targetElement = readerElement.querySelector<HTMLElement>(
    `[data-reader-paragraph-index="${input.paragraphIndex}"]`,
  );

  if (targetElement) {
    const readerRect = readerElement.getBoundingClientRect();
    const targetRect = targetElement.getBoundingClientRect();

    if (progressMode === 'horizontal') {
      scrollReaderToOffset(
        readerElement,
        progressMode,
        getReaderScrollOffset(readerElement, progressMode) + (readerRect.right - targetRect.right - input.paragraphOffsetPx),
      );
      return;
    }

    readerElement.scrollTop += targetRect.top - readerRect.top - input.paragraphOffsetPx;
    return;
  }

  scrollReaderToOffset(
    readerElement,
    progressMode,
    getReaderMaxScrollOffset(readerElement, progressMode) * clampUnitInterval(input.chapterProgress),
  );
}

function getCurrentReaderParagraphPosition(readerElement: HTMLDivElement, scrollAxis: ReaderScrollAxis) {
  const paragraphElements = Array.from(
    readerElement.querySelectorAll<HTMLElement>(readerParagraphSelector),
  );

  if (paragraphElements.length === 0) {
    return null;
  }

  const readerRect = readerElement.getBoundingClientRect();
  const anchorTop = readerRect.top + 48;
  const anchorRight = readerRect.right - 48;
  let currentElement = paragraphElements[0];

  for (const paragraphElement of paragraphElements) {
    if (scrollAxis === 'horizontal') {
      if (paragraphElement.getBoundingClientRect().right < anchorRight) {
        break;
      }

      currentElement = paragraphElement;
      continue;
    }

    if (paragraphElement.getBoundingClientRect().top > anchorTop) {
      break;
    }

    currentElement = paragraphElement;
  }

  const paragraphIndex = Number(currentElement.dataset.readerParagraphIndex);

  if (!Number.isInteger(paragraphIndex) || paragraphIndex < 0) {
    return null;
  }

  return {
    paragraphIndex,
    paragraphOffsetPx: scrollAxis === 'horizontal'
      ? readerRect.right - currentElement.getBoundingClientRect().right
      : currentElement.getBoundingClientRect().top - readerRect.top,
  };
}

function getReaderScrollProgress(readerElement: HTMLDivElement, scrollAxis: ReaderScrollAxis) {
  const maxScrollOffset = getReaderMaxScrollOffset(readerElement, scrollAxis);

  if (maxScrollOffset <= 0) {
    return 0;
  }

  return clampUnitInterval(getReaderScrollOffset(readerElement, scrollAxis) / maxScrollOffset);
}

function clampUnitInterval(value: number) {
  if (!Number.isFinite(value)) {
    return 0;
  }

  return Math.min(Math.max(value, 0), 1);
}
