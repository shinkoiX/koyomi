export const readerChapterBatchLimit = 50;

export function parseReaderChapterBatchInput(body: unknown):
  | {success: true; data: {chapterIds: string[]}}
  | {success: false; error: string} {
  if (!isRecord(body) || !Array.isArray(body.chapterIds)) {
    return {success: false, error: 'Chapter IDs must be an array.'};
  }

  if (body.chapterIds.length === 0) {
    return {success: false, error: 'At least one chapter ID is required.'};
  }

  if (body.chapterIds.length > readerChapterBatchLimit) {
    return {success: false, error: `At most ${readerChapterBatchLimit} chapter IDs can be requested.`};
  }

  if (body.chapterIds.some((chapterId) => typeof chapterId !== 'string' || chapterId.length === 0)) {
    return {success: false, error: 'Chapter IDs must be non-empty strings.'};
  }

  return {
    success: true,
    data: {
      chapterIds: body.chapterIds,
    },
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
