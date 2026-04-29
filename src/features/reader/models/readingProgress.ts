import type {ReaderBookPayload, UpdateReadingProgressRequest} from '@/features/library/models/types';

const readerParagraphSelector = '[data-reader-paragraph-index]';

export function captureReaderProgress(
  readerElement: HTMLDivElement | null,
  readerData: ReaderBookPayload | null,
): UpdateReadingProgressRequest | null {
  if (!readerElement || !readerData) {
    return null;
  }

  const activeChapterIndex = readerData.chapters.findIndex((chapter) => chapter.id === readerData.selectedChapterId);

  if (activeChapterIndex < 0) {
    return null;
  }

  const paragraphPosition = getCurrentReaderParagraphPosition(readerElement);
  const chapterProgress = getReaderScrollProgress(readerElement);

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
) {
  const targetElement = readerElement.querySelector<HTMLElement>(
    `[data-reader-paragraph-index="${input.paragraphIndex}"]`,
  );

  if (targetElement) {
    const readerTop = readerElement.getBoundingClientRect().top;
    const targetTop = targetElement.getBoundingClientRect().top;
    readerElement.scrollTop += targetTop - readerTop - input.paragraphOffsetPx;
    return;
  }

  const maxScrollTop = Math.max(readerElement.scrollHeight - readerElement.clientHeight, 0);
  readerElement.scrollTo({top: maxScrollTop * clampUnitInterval(input.chapterProgress)});
}

function getCurrentReaderParagraphPosition(readerElement: HTMLDivElement) {
  const paragraphElements = Array.from(
    readerElement.querySelectorAll<HTMLElement>(readerParagraphSelector),
  );

  if (paragraphElements.length === 0) {
    return null;
  }

  const readerTop = readerElement.getBoundingClientRect().top;
  const anchorTop = readerTop + 48;
  let currentElement = paragraphElements[0];

  for (const paragraphElement of paragraphElements) {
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
    paragraphOffsetPx: currentElement.getBoundingClientRect().top - readerTop,
  };
}

function getReaderScrollProgress(readerElement: HTMLDivElement) {
  const maxScrollTop = Math.max(readerElement.scrollHeight - readerElement.clientHeight, 0);

  if (maxScrollTop <= 0) {
    return 0;
  }

  return clampUnitInterval(readerElement.scrollTop / maxScrollTop);
}

function clampUnitInterval(value: number) {
  if (!Number.isFinite(value)) {
    return 0;
  }

  return Math.min(Math.max(value, 0), 1);
}
