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
    ? null
    : getCurrentReaderParagraphPosition(readerElement, progressMode);
  const chapterProgress = progressMode === readerPageTurnMode
    ? getReaderPageProgress(readerElement, 'horizontal')
    : progressMode === readerVerticalPageTurnMode
      ? getReaderPageProgress(readerElement, 'vertical')
      : getReaderScrollProgress(readerElement, progressMode);
  const pageProgress = progressMode === readerPageTurnMode
    ? getReaderPageSnapshotProgress(readerElement, 'horizontal')
    : progressMode === readerVerticalPageTurnMode
      ? getReaderPageSnapshotProgress(readerElement, 'vertical')
      : emptyReaderPageSnapshotProgress();

  return {
    bookProgress: readerData.chapters.length > 0
      ? (activeChapterIndex + chapterProgress) / readerData.chapters.length
      : chapterProgress,
    chapterId: readerData.selectedChapterId,
    chapterProgress,
    chapterTitle: readerData.selectedChapterTitle,
    ...pageProgress,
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
    pageCount: number | null;
    pageFlow: 'horizontal' | 'vertical' | null;
    pageIndex: number | null;
    pageLayoutKey: string | null;
  },
  progressMode: ReaderProgressMode,
) {
  if (progressMode === readerPageTurnMode) {
    readerElement.dataset.readerHorizontalRestoreProgress = String(clampUnitInterval(input.chapterProgress));
    setReaderPageRestoreSnapshot(readerElement, 'horizontal', input);
    readerElement.dispatchEvent(new CustomEvent('reader-horizontal-page-restore'));
    return;
  }

  if (progressMode === readerVerticalPageTurnMode) {
    readerElement.dataset.readerVerticalRestoreProgress = String(clampUnitInterval(input.chapterProgress));
    setReaderPageRestoreSnapshot(readerElement, 'vertical', input);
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

function setReaderPageRestoreSnapshot(
  readerElement: HTMLDivElement,
  flow: 'horizontal' | 'vertical',
  input: {
    pageCount: number | null;
    pageFlow: 'horizontal' | 'vertical' | null;
    pageIndex: number | null;
    pageLayoutKey: string | null;
  },
) {
  const prefix = flow === 'horizontal' ? 'readerHorizontal' : 'readerVertical';
  const layoutKeyName = `${prefix}RestorePageLayoutKey`;
  const pageIndexName = `${prefix}RestorePageIndex`;
  const pageCountName = `${prefix}RestorePageCount`;

  if (
    input.pageFlow !== flow ||
    !input.pageLayoutKey ||
    input.pageIndex === null ||
    input.pageCount === null ||
    input.pageCount <= 0
  ) {
    delete readerElement.dataset[layoutKeyName];
    delete readerElement.dataset[pageIndexName];
    delete readerElement.dataset[pageCountName];
    return;
  }

  readerElement.dataset[layoutKeyName] = input.pageLayoutKey;
  readerElement.dataset[pageIndexName] = String(input.pageIndex);
  readerElement.dataset[pageCountName] = String(input.pageCount);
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

  if (!Number.isFinite(pageIndex) || !Number.isFinite(pageCount) || pageCount <= 1) {
    return 0;
  }

  return clampUnitInterval(pageIndex / (pageCount - 1));
}

function getReaderPageSnapshotProgress(readerElement: HTMLDivElement, flow: 'horizontal' | 'vertical') {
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
  const pageLayoutKey = flow === 'horizontal'
    ? readerElement.dataset.readerHorizontalPageLayoutKey
    : readerElement.dataset.readerVerticalPageLayoutKey;

  if (
    !pageLayoutKey ||
    !Number.isInteger(pageIndex) ||
    !Number.isInteger(pageCount) ||
    pageIndex < 0 ||
    pageCount <= 0
  ) {
    return emptyReaderPageSnapshotProgress();
  }

  return {
    pageCount,
    pageFlow: flow,
    pageIndex: Math.min(pageIndex, pageCount - 1),
    pageLayoutKey,
  };
}

function emptyReaderPageSnapshotProgress() {
  return {
    pageCount: null,
    pageFlow: null,
    pageIndex: null,
    pageLayoutKey: null,
  };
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
