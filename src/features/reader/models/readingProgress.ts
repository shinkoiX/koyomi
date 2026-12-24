import type {ReaderBookPayload, UpdateReadingProgressRequest} from '@/features/library/models/types';
import {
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
export const readerVerticalPageTurnMode = 'verticalPageTurn' as const;
export type ReaderVerticalPageTurnMode = typeof readerVerticalPageTurnMode;
export type ReaderProgressMode = ReaderScrollAxis | ReaderPageTurnMode | ReaderVerticalPageTurnMode;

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

  const paragraphPosition = progressMode === readerPageTurnMode || progressMode === readerVerticalPageTurnMode
    ? getCurrentReaderPageParagraphPosition(readerElement)
    : getCurrentReaderParagraphPosition(readerElement, progressMode);
  const chapterProgress = progressMode === readerPageTurnMode
    ? getReaderPageProgress(readerElement, 'horizontal')
    : progressMode === readerVerticalPageTurnMode
      ? getReaderPageProgress(readerElement, 'vertical')
      : getReaderScrollProgress(readerElement, progressMode);

  if (chapterProgress === null) {
    return null;
  }

  return {
    bookProgress: readerData.chapters.length > 0
      ? (activeChapterIndex + chapterProgress) / readerData.chapters.length
      : chapterProgress,
    chapterId: readerData.selectedChapterId,
    chapterProgress,
    chapterTitle: readerData.selectedChapterTitle,
    contentRevision: readerData.contentRevision,
    paragraphIndex: paragraphPosition?.paragraphIndex ?? 0,
    paragraphOffsetPx: paragraphPosition?.paragraphOffsetPx ?? 0,
  };
}

export function isSingleReaderPage(element: HTMLDivElement, mode: ReaderProgressMode) {
  if (mode === readerPageTurnMode) return element.dataset.readerHorizontalPageCount === '1';
  if (mode === readerVerticalPageTurnMode) return element.dataset.readerVerticalPageCount === '1';
  return getReaderMaxScrollOffset(element, mode) <= 0;
}

export function restoreReaderProgress(
  readerElement: HTMLDivElement,
  input: {
    paragraphIndex: number;
    paragraphOffsetPx: number;
    chapterProgress: number;
    bookProgress?: number;
  },
  progressMode: ReaderProgressMode,
) {
  // The final paragraph can span several pages. A completed book belongs at its actual end.
  if (input.bookProgress === 1 && input.chapterProgress === 1) {
    input = {...input, paragraphIndex: 0, paragraphOffsetPx: 0};
    if (progressMode !== readerPageTurnMode && progressMode !== readerVerticalPageTurnMode) {
      scrollReaderToOffset(readerElement, progressMode, getReaderMaxScrollOffset(readerElement, progressMode));
      return;
    }
  }
  if (progressMode === readerPageTurnMode) {
    readerElement.dataset.readerHorizontalRestoreProgress = String(clampUnitInterval(input.chapterProgress));
    setReaderPageRestoreParagraphIndex(readerElement, 'horizontal', input);
    readerElement.dispatchEvent(new CustomEvent('reader-horizontal-page-restore'));
    return;
  }

  if (progressMode === readerVerticalPageTurnMode) {
    readerElement.dataset.readerVerticalRestoreProgress = String(clampUnitInterval(input.chapterProgress));
    setReaderPageRestoreParagraphIndex(readerElement, 'vertical', input);
    readerElement.dispatchEvent(new CustomEvent('reader-vertical-page-restore'));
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

function setReaderPageRestoreParagraphIndex(
  readerElement: HTMLDivElement,
  flow: 'horizontal' | 'vertical',
  input: {
    chapterProgress: number;
    paragraphIndex: number;
    paragraphOffsetPx: number;
  },
) {
  const key = flow === 'horizontal' ? 'readerHorizontalRestoreParagraphIndex' : 'readerVerticalRestoreParagraphIndex';

  if (!hasRestorablePageParagraphIndex(input)) {
    delete readerElement.dataset[key];
    return;
  }

  readerElement.dataset[key] = String(input.paragraphIndex);
}

function hasRestorablePageParagraphIndex(input: {
  chapterProgress: number;
  paragraphIndex: number;
  paragraphOffsetPx: number;
}) {
  if (!Number.isInteger(input.paragraphIndex) || input.paragraphIndex < 0) {
    return false;
  }

  return input.paragraphIndex > 0 || input.paragraphOffsetPx !== 0 || input.chapterProgress <= 0;
}

export function getReaderPageRestoreAppliedEvent(progressMode: ReaderProgressMode) {
  if (progressMode === readerPageTurnMode) {
    return 'reader-horizontal-page-restored';
  }

  if (progressMode === readerVerticalPageTurnMode) {
    return 'reader-vertical-page-restored';
  }

  return null;
}

function getReaderPageProgress(readerElement: HTMLDivElement, flow: 'horizontal' | 'vertical') {
  const isPaginationComplete = (
    flow === 'horizontal'
      ? readerElement.dataset.readerHorizontalPaginationComplete
      : readerElement.dataset.readerVerticalPaginationComplete
  ) === 'true';
  const pageIndex = Number(
    flow === 'horizontal'
      ? readerElement.dataset.readerHorizontalPageIndex
      : readerElement.dataset.readerVerticalPageIndex,
  );
  const pageCount = Number(
    flow === 'horizontal'
      ? readerElement.dataset.readerHorizontalPageCount
      : readerElement.dataset.readerVerticalPageCount,
  );

  if (!isPaginationComplete) {
    return null;
  }

  if (!Number.isFinite(pageIndex) || !Number.isFinite(pageCount) || pageCount <= 1) {
    return 0;
  }

  return clampUnitInterval(pageIndex / (pageCount - 1));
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

function getCurrentReaderPageParagraphPosition(readerElement: HTMLDivElement) {
  const currentElement = readerElement.querySelector<HTMLElement>(
    `.reader-page-track .reader-page-content ${readerParagraphSelector}`,
  );

  if (!currentElement) {
    return null;
  }

  const paragraphIndex = Number(currentElement.dataset.readerParagraphIndex);

  if (!Number.isInteger(paragraphIndex) || paragraphIndex < 0) {
    return null;
  }

  return {
    paragraphIndex,
    paragraphOffsetPx: 0,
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
