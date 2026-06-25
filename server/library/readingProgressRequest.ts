import type {UpdateReadingProgressInput} from '../types.js';

type PageProgressInput = Pick<UpdateReadingProgressInput, 'pageCount' | 'pageFlow' | 'pageIndex' | 'pageLayoutKey'>;

export function parseReadingProgressInput(bookId: string, body: unknown):
  | {success: true; data: UpdateReadingProgressInput}
  | {success: false; error: string} {
  if (!isRecord(body)) {
    return {success: false, error: 'Invalid request body.'};
  }

  const chapterId = typeof body.chapterId === 'string' ? body.chapterId.trim() : '';
  const chapterTitle = typeof body.chapterTitle === 'string' ? body.chapterTitle.trim() : '';
  const paragraphIndex = parseNonNegativeInteger(body.paragraphIndex);
  const paragraphOffsetPx = parseFiniteNumber(body.paragraphOffsetPx);
  const chapterProgress = parseUnitInterval(body.chapterProgress);
  const bookProgress = parseUnitInterval(body.bookProgress);
  const pageProgress = parsePageProgress(body);

  if (!chapterId) {
    return {success: false, error: 'Chapter id is required.'};
  }

  if (
    paragraphIndex === null ||
    paragraphOffsetPx === null ||
    chapterProgress === null ||
    bookProgress === null
  ) {
    return {success: false, error: 'Reading progress values are invalid.'};
  }

  return {
    success: true,
    data: {
      bookId,
      bookProgress,
      chapterId,
      chapterTitle: chapterTitle || chapterId,
      chapterProgress,
      ...pageProgress,
      paragraphIndex,
      paragraphOffsetPx,
    },
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function parseNonNegativeInteger(value: unknown) {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
    return null;
  }

  return value;
}

function parseFiniteNumber(value: unknown) {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function parseUnitInterval(value: unknown) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 1) {
    return null;
  }

  return value;
}

function parsePageProgress(body: Record<string, unknown>): PageProgressInput {
  const pageFlow: PageProgressInput['pageFlow'] = body.pageFlow === 'horizontal' || body.pageFlow === 'vertical'
    ? body.pageFlow
    : null;
  const pageLayoutKey = typeof body.pageLayoutKey === 'string' && body.pageLayoutKey.trim().length > 0
    ? body.pageLayoutKey.trim()
    : null;
  const pageIndex = parseNonNegativeInteger(body.pageIndex);
  const pageCount = parsePositiveInteger(body.pageCount);

  if (!pageFlow || !pageLayoutKey || pageIndex === null || pageCount === null) {
    return emptyPageProgress();
  }

  return {
    pageCount,
    pageFlow,
    pageIndex: Math.min(pageIndex, pageCount - 1),
    pageLayoutKey,
  };
}

function parsePositiveInteger(value: unknown) {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 1) {
    return null;
  }

  return value;
}

function emptyPageProgress(): PageProgressInput {
  return {
    pageCount: null,
    pageFlow: null,
    pageIndex: null,
    pageLayoutKey: null,
  };
}
