export const readerChapterBatchLimit = 50;

export function parseMangaVolumeCompletionInput(body: unknown):
  | {success: true; data: {scope: 'through' | 'volume'}}
  | {success: false; error: string} {
  if (!isRecord(body) || (body.scope !== 'through' && body.scope !== 'volume')) {
    return {success: false, error: 'Manga volume completion scope must be volume or through.'};
  }

  return {success: true, data: {scope: body.scope}};
}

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

export function parseDeleteBookInput(body: unknown):
  | {success: true; data: {deleteSourceFiles: boolean}}
  | {success: false; error: string} {
  if (body === undefined || body === null) {
    return {success: true, data: {deleteSourceFiles: false}};
  }

  if (!isRecord(body)) {
    return {success: false, error: 'Delete book input must be an object.'};
  }

  if (body.deleteSourceFiles === undefined) {
    return {success: true, data: {deleteSourceFiles: false}};
  }

  if (typeof body.deleteSourceFiles !== 'boolean') {
    return {success: false, error: 'Delete source files must be true or false.'};
  }

  return {success: true, data: {deleteSourceFiles: body.deleteSourceFiles}};
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
