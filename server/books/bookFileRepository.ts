import {randomUUID} from 'node:crypto';

import {database} from '../database.js';
import type {BookFileRecord, BookFileSourceType} from '../types.js';
import {createBookContentRevision} from './bookContentRevision.js';
import {mapBookFileRow, type BookFileRow} from './bookRowMappers.js';

export function listBookFilesByShelfId(shelfId: string) {
  const rows = database
    .prepare(`
      SELECT
        id,
        book_id,
        shelf_id,
        stored_path,
        source_type,
        file_name,
        file_size,
        file_mtime,
        page_count,
        content_fingerprint,
        is_missing,
        last_scanned_at,
        created_at,
        updated_at
      FROM book_files
      WHERE shelf_id = ?
    `)
    .all(shelfId) as BookFileRow[];

  return rows.map(mapBookFileRow);
}

export function getBookFileByPath(shelfId: string, storedPath: string) {
  const row = database
    .prepare(`
      SELECT
        id,
        book_id,
        shelf_id,
        stored_path,
        source_type,
        file_name,
        file_size,
        file_mtime,
        page_count,
        content_fingerprint,
        is_missing,
        last_scanned_at,
        created_at,
        updated_at
      FROM book_files
      WHERE shelf_id = ? AND stored_path = ?
    `)
    .get(shelfId, storedPath) as BookFileRow | undefined;

  return row ? mapBookFileRow(row) : null;
}

export function getBookFileById(bookFileId: string) {
  const row = database
    .prepare(`
      SELECT
        id,
        book_id,
        shelf_id,
        stored_path,
        source_type,
        file_name,
        file_size,
        file_mtime,
        page_count,
        content_fingerprint,
        is_missing,
        last_scanned_at,
        created_at,
        updated_at
      FROM book_files
      WHERE id = ?
      LIMIT 1
    `)
    .get(bookFileId) as BookFileRow | undefined;

  return row ? mapBookFileRow(row) : null;
}

export function getActiveBookFileByBookId(bookId: string) {
  const row = database
    .prepare(`
      SELECT
        id,
        book_id,
        shelf_id,
        stored_path,
        source_type,
        file_name,
        file_size,
        file_mtime,
        page_count,
        content_fingerprint,
        is_missing,
        last_scanned_at,
        created_at,
        updated_at
      FROM book_files
      WHERE book_id = ?
        AND is_missing = 0
      ORDER BY datetime(updated_at) DESC, id DESC
      LIMIT 1
    `)
    .get(bookId) as BookFileRow | undefined;

  return row ? mapBookFileRow(row) : null;
}

export function listBookFilesByBookId(bookId: string) {
  const rows = database
    .prepare(`
      SELECT
        id,
        book_id,
        shelf_id,
        stored_path,
        source_type,
        file_name,
        file_size,
        file_mtime,
        page_count,
        content_fingerprint,
        is_missing,
        last_scanned_at,
        created_at,
        updated_at
      FROM book_files
      WHERE book_id = ?
    `)
    .all(bookId) as BookFileRow[];

  return rows.map(mapBookFileRow);
}

export function getBookContentRevision(bookId: string) {
  const rows = database
    .prepare(`
      SELECT id, content_fingerprint, file_mtime
      FROM book_files
      WHERE book_id = ?
        AND is_missing = 0
      ORDER BY id ASC
    `)
    .all(bookId) as Array<{id: string; content_fingerprint: string; file_mtime: number}>;

  return createBookContentRevision(rows.map((row) => ({
    contentFingerprint: row.content_fingerprint,
    fileMtime: row.file_mtime,
    id: row.id,
  })));
}

export function createBookFile(input: {
  bookId: string;
  shelfId: string;
  storedPath: string;
  sourceType: BookFileSourceType;
  fileName: string;
  fileSize: number;
  fileMtime: number;
  pageCount?: number;
  contentFingerprint: string;
  lastScannedAt: string;
}) {
  const timestamp = new Date().toISOString();
  const bookFile: BookFileRecord = {
    id: randomUUID(),
    bookId: input.bookId,
    shelfId: input.shelfId,
    storedPath: input.storedPath,
    sourceType: input.sourceType,
    fileName: input.fileName,
    fileSize: input.fileSize,
    fileMtime: input.fileMtime,
    pageCount: input.pageCount ?? 0,
    contentFingerprint: input.contentFingerprint,
    isMissing: false,
    lastScannedAt: input.lastScannedAt,
    createdAt: timestamp,
    updatedAt: timestamp,
  };

  database
    .prepare(`
      INSERT INTO book_files (
        id,
        book_id,
        shelf_id,
        stored_path,
        source_type,
        file_name,
        file_size,
        file_mtime,
        page_count,
        content_fingerprint,
        is_missing,
        last_scanned_at,
        created_at,
        updated_at
      )
      VALUES (
        @id,
        @book_id,
        @shelf_id,
        @stored_path,
        @source_type,
        @file_name,
        @file_size,
        @file_mtime,
        @page_count,
        @content_fingerprint,
        @is_missing,
        @last_scanned_at,
        @created_at,
        @updated_at
      )
    `)
    .run({
      id: bookFile.id,
      book_id: bookFile.bookId,
      shelf_id: bookFile.shelfId,
      stored_path: bookFile.storedPath,
      source_type: bookFile.sourceType,
      file_name: bookFile.fileName,
      file_size: bookFile.fileSize,
      file_mtime: bookFile.fileMtime,
      page_count: bookFile.pageCount,
      content_fingerprint: bookFile.contentFingerprint,
      is_missing: 0,
      last_scanned_at: bookFile.lastScannedAt,
      created_at: bookFile.createdAt,
      updated_at: bookFile.updatedAt,
    });

  return bookFile;
}

export function updateBookFileFromScan(
  id: string,
  input: {
    bookId: string;
    sourceType: BookFileSourceType;
    fileName: string;
    fileSize: number;
    fileMtime: number;
    pageCount?: number;
    contentFingerprint: string;
    lastScannedAt: string;
  },
) {
  const updatedAt = new Date().toISOString();

  database
    .prepare(`
      UPDATE book_files
      SET book_id = @book_id,
          source_type = @source_type,
          file_name = @file_name,
          file_size = @file_size,
          file_mtime = @file_mtime,
          page_count = COALESCE(@page_count, page_count),
          content_fingerprint = @content_fingerprint,
          is_missing = 0,
          last_scanned_at = @last_scanned_at,
          updated_at = @updated_at
      WHERE id = @id
    `)
    .run({
      id,
      book_id: input.bookId,
      source_type: input.sourceType,
      file_name: input.fileName,
      file_size: input.fileSize,
      file_mtime: input.fileMtime,
      page_count: input.pageCount ?? null,
      content_fingerprint: input.contentFingerprint,
      last_scanned_at: input.lastScannedAt,
      updated_at: updatedAt,
    });
}

export function updateBookFilePageCount(id: string, pageCount: number) {
  database
    .prepare(`
      UPDATE book_files
      SET page_count = ?,
          updated_at = ?
      WHERE id = ?
    `)
    .run(pageCount, new Date().toISOString(), id);
}

export function markBookFileMissing(id: string, lastScannedAt: string) {
  const updatedAt = new Date().toISOString();

  database
    .prepare(`
      UPDATE book_files
      SET is_missing = 1,
          last_scanned_at = @last_scanned_at,
          updated_at = @updated_at
      WHERE id = @id
    `)
    .run({
      id,
      last_scanned_at: lastScannedAt,
      updated_at: updatedAt,
    });
}

export function deleteBookFile(id: string) {
  database
    .prepare(`
      DELETE FROM book_files
      WHERE id = ?
    `)
    .run(id);
}
