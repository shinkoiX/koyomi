import type {UpdateReadingProgressInput} from '../types.js';

export function parseReadingProgressInput(bookId: string, body: unknown):
  | {success: true; data: UpdateReadingProgressInput}
  | {success: false; error: string} {
  if (!isRecord(body)) {
    return {success: false, error: 'Invalid request body.'};
  }

  const chapterId = typeof body.chapterId === 'string' ? body.chapterId.trim() : '';
  const contentRevision = typeof body.contentRevision === 'string' ? body.contentRevision.trim() : '';
  const chapterTitle = typeof body.chapterTitle === 'string' ? body.chapterTitle.trim() : '';
  const paragraphIndex = parseNonNegativeInteger(body.paragraphIndex);
  const paragraphOffsetPx = parseFiniteNumber(body.paragraphOffsetPx);
  const chapterProgress = parseUnitInterval(body.chapterProgress);
  const bookProgress = parseUnitInterval(body.bookProgress);
  const expectedUpdatedAt = parseExpectedUpdatedAt(body.expectedUpdatedAt);

  if (!chapterId || !contentRevision) {
    return {success: false, error: 'Chapter id and content revision are required.'};
  }

  if (
    paragraphIndex === null ||
    paragraphOffsetPx === null ||
    chapterProgress === null ||
    bookProgress === null ||
    expectedUpdatedAt === invalidExpectedUpdatedAt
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
      contentRevision,
      chapterProgress,
      paragraphIndex,
      paragraphOffsetPx,
      ...(expectedUpdatedAt === undefined ? {} : {expectedUpdatedAt}),
    },
  };
}

const invalidExpectedUpdatedAt = Symbol('invalid-expected-updated-at');

function parseExpectedUpdatedAt(
  value: unknown,
): string | null | undefined | typeof invalidExpectedUpdatedAt {
  if (value === undefined) return undefined;
  if (value === null) return null;

  return typeof value === 'string' && value.length > 0
    ? value
    : invalidExpectedUpdatedAt;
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
