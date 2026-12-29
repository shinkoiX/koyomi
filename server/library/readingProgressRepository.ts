import {database} from '../database.js';
import type {ReadingProgressRecord, UpdateReadingProgressInput} from '../types.js';

interface ReadingProgressRow {
  book_id: string;
  chapter_id: string;
  chapter_title: string;
  content_revision: string;
  paragraph_index: number;
  paragraph_offset_px: number;
  chapter_progress: number;
  book_progress: number;
  updated_at: string;
}

const selectReadingProgressByBookIdStatement = database.prepare(`
  SELECT
    book_id,
    content_revision,
    chapter_id,
    chapter_title,
    paragraph_index,
    paragraph_offset_px,
    chapter_progress,
    book_progress,
    updated_at
  FROM reading_progress
  WHERE book_id = ?
`);

const selectAllRecentReadingProgressStatement = database.prepare(`
  SELECT
    rp.book_id,
    rp.content_revision,
    rp.chapter_id,
    rp.chapter_title,
    rp.paragraph_index,
    rp.paragraph_offset_px,
    rp.chapter_progress,
    rp.book_progress,
    rp.updated_at
  FROM reading_progress rp
  WHERE EXISTS (
    SELECT 1
    FROM books b
    JOIN book_files f ON f.book_id = b.id
    WHERE b.id = rp.book_id
      AND f.is_missing = 0
  )
  ORDER BY rp.updated_at DESC, rp.book_id DESC
`);

const selectRecentReadingProgressStatement = database.prepare(`
  SELECT
    rp.book_id,
    rp.content_revision,
    rp.chapter_id,
    rp.chapter_title,
    rp.paragraph_index,
    rp.paragraph_offset_px,
    rp.chapter_progress,
    rp.book_progress,
    rp.updated_at
  FROM reading_progress rp
  WHERE EXISTS (
    SELECT 1
    FROM books b
    JOIN book_files f ON f.book_id = b.id
    WHERE b.id = rp.book_id
      AND f.is_missing = 0
  )
  ORDER BY rp.updated_at DESC, rp.book_id DESC
  LIMIT ?
`);

const upsertReadingProgressStatement = database.prepare(`
  INSERT INTO reading_progress (
    book_id,
    content_revision,
    chapter_id,
    chapter_title,
    paragraph_index,
    paragraph_offset_px,
    chapter_progress,
    book_progress,
    updated_at
  )
  VALUES (
    @book_id,
    @content_revision,
    @chapter_id,
    @chapter_title,
    @paragraph_index,
    @paragraph_offset_px,
    @chapter_progress,
    @book_progress,
    @updated_at
  )
  ON CONFLICT(book_id) DO UPDATE SET
    chapter_id = excluded.chapter_id,
    chapter_title = excluded.chapter_title,
    content_revision = excluded.content_revision,
    paragraph_index = excluded.paragraph_index,
    paragraph_offset_px = excluded.paragraph_offset_px,
    chapter_progress = excluded.chapter_progress,
    book_progress = excluded.book_progress,
    updated_at = excluded.updated_at
`);

const updateReadingProgressContentRevisionStatement = database.prepare(`
  UPDATE reading_progress
  SET content_revision = ?
  WHERE book_id = ?
    AND content_revision <> ?
`);

export function getReadingProgress(bookId: string) {
  const row = selectReadingProgressByBookIdStatement.get(bookId) as ReadingProgressRow | undefined;

  return row ? mapReadingProgressRow(row) : null;
}

export function listRecentReadingProgress(limit?: number) {
  const rows = limit === undefined
    ? selectAllRecentReadingProgressStatement.all() as ReadingProgressRow[]
    : selectRecentReadingProgressStatement.all(Math.max(Math.trunc(limit), 1)) as ReadingProgressRow[];

  return rows.map(mapReadingProgressRow);
}

export function upsertReadingProgress(input: UpdateReadingProgressInput) {
  const previousUpdatedAt = getReadingProgress(input.bookId)?.updatedAt;
  const progress: ReadingProgressRecord = {
    bookId: input.bookId,
    bookProgress: clampProgress(input.bookProgress),
    chapterId: input.chapterId,
    chapterTitle: input.chapterTitle,
    contentRevision: input.contentRevision,
    chapterProgress: clampProgress(input.chapterProgress),
    paragraphIndex: Math.max(0, Math.trunc(input.paragraphIndex)),
    paragraphOffsetPx: Number.isFinite(input.paragraphOffsetPx) ? input.paragraphOffsetPx : 0,
    updatedAt: getNextUpdatedAt(previousUpdatedAt),
  };

  upsertReadingProgressStatement.run({
    book_id: progress.bookId,
    book_progress: progress.bookProgress,
    chapter_id: progress.chapterId,
    chapter_title: progress.chapterTitle,
    content_revision: progress.contentRevision,
    chapter_progress: progress.chapterProgress,
    paragraph_index: progress.paragraphIndex,
    paragraph_offset_px: progress.paragraphOffsetPx,
    updated_at: progress.updatedAt,
  });

  return progress;
}

function getNextUpdatedAt(previousUpdatedAt: string | undefined) {
  const now = Date.now();
  const previous = previousUpdatedAt ? Date.parse(previousUpdatedAt) : Number.NaN;

  return new Date(Number.isFinite(previous) && previous >= now ? previous + 1 : now).toISOString();
}

export function updateMangaProgressAfterScan(
  bookId: string,
  contentRevision: string,
  bookProgress: number,
) {
  database.prepare(`
    UPDATE reading_progress
    SET content_revision = ?, book_progress = ?
    WHERE book_id = ?
  `).run(contentRevision, bookProgress, bookId);
}

export function updateReadingProgressContentRevision(
  bookId: string,
  contentRevision: string,
) {
  return updateReadingProgressContentRevisionStatement
    .run(contentRevision, bookId, contentRevision)
    .changes > 0;
}

function mapReadingProgressRow(row: ReadingProgressRow): ReadingProgressRecord {
  return {
    bookId: row.book_id,
    bookProgress: row.book_progress,
    chapterId: row.chapter_id,
    chapterTitle: row.chapter_title,
    contentRevision: row.content_revision,
    chapterProgress: row.chapter_progress,
    paragraphIndex: row.paragraph_index,
    paragraphOffsetPx: row.paragraph_offset_px,
    updatedAt: row.updated_at,
  };
}

function clampProgress(value: number) {
  if (!Number.isFinite(value)) {
    return 0;
  }

  return Math.min(Math.max(value, 0), 1);
}
