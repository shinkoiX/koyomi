import {database} from '../database.js';
import type {ReadingProgressRecord, UpdateReadingProgressInput} from '../types.js';

type PageProgressRecord = Pick<ReadingProgressRecord, 'pageCount' | 'pageFlow' | 'pageIndex' | 'pageLayoutKey'>;

interface ReadingProgressRow {
  book_id: string;
  chapter_id: string;
  chapter_title: string;
  paragraph_index: number;
  paragraph_offset_px: number;
  chapter_progress: number;
  book_progress: number;
  page_count: number | null;
  page_flow: string | null;
  page_index: number | null;
  page_layout_key: string | null;
  updated_at: string;
}

const selectReadingProgressByBookIdStatement = database.prepare(`
  SELECT
    book_id,
    chapter_id,
    chapter_title,
    paragraph_index,
    paragraph_offset_px,
    chapter_progress,
    book_progress,
    page_flow,
    page_layout_key,
    page_index,
    page_count,
    updated_at
  FROM reading_progress
  WHERE book_id = ?
`);

const selectRecentReadingProgressStatement = database.prepare(`
  SELECT
    rp.book_id,
    rp.chapter_id,
    rp.chapter_title,
    rp.paragraph_index,
    rp.paragraph_offset_px,
    rp.chapter_progress,
    rp.book_progress,
    rp.page_flow,
    rp.page_layout_key,
    rp.page_index,
    rp.page_count,
    rp.updated_at
  FROM reading_progress rp
  WHERE EXISTS (
    SELECT 1
    FROM books b
    JOIN book_files f ON f.book_id = b.id
    WHERE b.id = rp.book_id
      AND f.is_missing = 0
  )
  ORDER BY datetime(rp.updated_at) DESC, rp.book_id DESC
  LIMIT ?
`);

const upsertReadingProgressStatement = database.prepare(`
  INSERT INTO reading_progress (
    book_id,
    chapter_id,
    chapter_title,
    paragraph_index,
    paragraph_offset_px,
    chapter_progress,
    book_progress,
    page_flow,
    page_layout_key,
    page_index,
    page_count,
    updated_at
  )
  VALUES (
    @book_id,
    @chapter_id,
    @chapter_title,
    @paragraph_index,
    @paragraph_offset_px,
    @chapter_progress,
    @book_progress,
    @page_flow,
    @page_layout_key,
    @page_index,
    @page_count,
    @updated_at
  )
  ON CONFLICT(book_id) DO UPDATE SET
    chapter_id = excluded.chapter_id,
    chapter_title = excluded.chapter_title,
    paragraph_index = excluded.paragraph_index,
    paragraph_offset_px = excluded.paragraph_offset_px,
    chapter_progress = excluded.chapter_progress,
    book_progress = excluded.book_progress,
    page_flow = excluded.page_flow,
    page_layout_key = excluded.page_layout_key,
    page_index = excluded.page_index,
    page_count = excluded.page_count,
    updated_at = excluded.updated_at
`);

export function getReadingProgress(bookId: string) {
  const row = selectReadingProgressByBookIdStatement.get(bookId) as ReadingProgressRow | undefined;

  return row ? mapReadingProgressRow(row) : null;
}

export function listRecentReadingProgress(limit: number) {
  const boundedLimit = Math.min(Math.max(Math.trunc(limit), 1), 20);
  const rows = selectRecentReadingProgressStatement.all(boundedLimit) as ReadingProgressRow[];

  return rows.map(mapReadingProgressRow);
}

export function upsertReadingProgress(input: UpdateReadingProgressInput) {
  const progress: ReadingProgressRecord = {
    bookId: input.bookId,
    bookProgress: clampProgress(input.bookProgress),
    chapterId: input.chapterId,
    chapterTitle: input.chapterTitle,
    chapterProgress: clampProgress(input.chapterProgress),
    ...normalizePageProgress(input),
    paragraphIndex: Math.max(0, Math.trunc(input.paragraphIndex)),
    paragraphOffsetPx: Number.isFinite(input.paragraphOffsetPx) ? input.paragraphOffsetPx : 0,
    updatedAt: new Date().toISOString(),
  };

  upsertReadingProgressStatement.run({
    book_id: progress.bookId,
    book_progress: progress.bookProgress,
    chapter_id: progress.chapterId,
    chapter_title: progress.chapterTitle,
    chapter_progress: progress.chapterProgress,
    page_count: progress.pageCount,
    page_flow: progress.pageFlow,
    page_index: progress.pageIndex,
    page_layout_key: progress.pageLayoutKey,
    paragraph_index: progress.paragraphIndex,
    paragraph_offset_px: progress.paragraphOffsetPx,
    updated_at: progress.updatedAt,
  });

  return progress;
}

function mapReadingProgressRow(row: ReadingProgressRow): ReadingProgressRecord {
  return {
    bookId: row.book_id,
    bookProgress: row.book_progress,
    chapterId: row.chapter_id,
    chapterTitle: row.chapter_title,
    chapterProgress: row.chapter_progress,
    ...mapPageProgressRow(row),
    paragraphIndex: row.paragraph_index,
    paragraphOffsetPx: row.paragraph_offset_px,
    updatedAt: row.updated_at,
  };
}

function normalizePageProgress(input: UpdateReadingProgressInput): PageProgressRecord {
  if (
    (input.pageFlow !== 'horizontal' && input.pageFlow !== 'vertical') ||
    !input.pageLayoutKey ||
    input.pageIndex === null ||
    input.pageCount === null ||
    input.pageCount <= 0
  ) {
    return emptyPageProgress();
  }

  return {
    pageCount: Math.max(1, Math.trunc(input.pageCount)),
    pageFlow: input.pageFlow,
    pageIndex: Math.min(Math.max(0, Math.trunc(input.pageIndex)), Math.max(0, Math.trunc(input.pageCount) - 1)),
    pageLayoutKey: input.pageLayoutKey,
  };
}

function mapPageProgressRow(row: ReadingProgressRow): PageProgressRecord {
  if (
    (row.page_flow !== 'horizontal' && row.page_flow !== 'vertical') ||
    !row.page_layout_key ||
    row.page_index === null ||
    row.page_count === null ||
    row.page_count <= 0
  ) {
    return emptyPageProgress();
  }

  return {
    pageCount: row.page_count,
    pageFlow: row.page_flow,
    pageIndex: row.page_index,
    pageLayoutKey: row.page_layout_key,
  };
}

function emptyPageProgress(): PageProgressRecord {
  return {
    pageCount: null,
    pageFlow: null,
    pageIndex: null,
    pageLayoutKey: null,
  };
}

function clampProgress(value: number) {
  if (!Number.isFinite(value)) {
    return 0;
  }

  return Math.min(Math.max(value, 0), 1);
}
