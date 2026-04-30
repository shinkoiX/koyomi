import {randomUUID} from 'node:crypto';

import {database} from './database.js';
import type {
  BookFileRecord,
  BookFileSourceType,
  BookRecord,
  CatalogBookRecord,
  CatalogLibraryBookRecord,
  RecentCatalogBookRecord,
} from './types.js';

interface BookRow {
  id: string;
  shelf_id: string;
  content_fingerprint: string;
  title: string;
  author: string;
  cover: string;
  cover_thumbnail: string;
  description: string;
  publisher: string;
  language: string;
  published_at: string;
  isbn: string;
  subjects_json: string;
  created_at: string;
  updated_at: string;
}

interface BookFileRow {
  id: string;
  book_id: string;
  shelf_id: string;
  stored_path: string;
  source_type: BookFileSourceType;
  file_name: string;
  file_size: number;
  file_mtime: number;
  content_fingerprint: string;
  is_missing: number;
  last_scanned_at: string;
  created_at: string;
  updated_at: string;
}

interface CatalogBookRow {
  id: string;
  shelf_id: string;
  title: string;
  author: string;
  cover: string;
  cover_thumbnail: string;
  description: string;
  publisher: string;
  language: string;
  published_at: string;
  isbn: string;
  subjects_json: string;
  updated_at: string;
}

interface BookSummaryRow {
  id: string;
  shelf_id: string;
  title: string;
  author: string;
  cover: string;
  cover_thumbnail: string;
  description: string;
  publisher: string;
  language: string;
  published_at: string;
  isbn: string;
  subjects_json: string;
  updated_at: string;
}

export function getBookByFingerprint(shelfId: string, contentFingerprint: string) {
  const row = database
    .prepare(`
      SELECT
        id,
        shelf_id,
        content_fingerprint,
        title,
        author,
        cover,
        cover_thumbnail,
        description,
        publisher,
        language,
        published_at,
        isbn,
        subjects_json,
        created_at,
        updated_at
      FROM books
      WHERE shelf_id = ? AND content_fingerprint = ?
    `)
    .get(shelfId, contentFingerprint) as BookRow | undefined;

  return row ? mapBookRow(row) : null;
}

export function listBooksByShelfId(shelfId: string) {
  const rows = database
    .prepare(`
      SELECT
        id,
        shelf_id,
        content_fingerprint,
        title,
        author,
        cover,
        cover_thumbnail,
        description,
        publisher,
        language,
        published_at,
        isbn,
        subjects_json,
        created_at,
        updated_at
      FROM books
      WHERE shelf_id = ?
    `)
    .all(shelfId) as BookRow[];

  return rows.map(mapBookRow);
}

export function createBook(input: {
  shelfId: string;
  contentFingerprint: string;
  title: string;
  author: string;
  cover: string;
  coverThumbnail: string;
  description: string;
  publisher: string;
  language: string;
  publishedAt: string;
  isbn: string;
  subjects: string[];
}) {
  const timestamp = new Date().toISOString();
  const book: BookRecord = {
    id: randomUUID(),
    shelfId: input.shelfId,
    contentFingerprint: input.contentFingerprint,
    title: input.title,
    author: input.author,
    cover: input.cover,
    coverThumbnail: input.coverThumbnail,
    description: input.description,
    publisher: input.publisher,
    language: input.language,
    publishedAt: input.publishedAt,
    isbn: input.isbn,
    subjects: input.subjects,
    createdAt: timestamp,
    updatedAt: timestamp,
  };

  database
    .prepare(`
      INSERT INTO books (
        id,
        shelf_id,
        content_fingerprint,
        title,
        author,
        cover,
        cover_thumbnail,
        description,
        publisher,
        language,
        published_at,
        isbn,
        subjects_json,
        created_at,
        updated_at
      )
      VALUES (
        @id,
        @shelf_id,
        @content_fingerprint,
        @title,
        @author,
        @cover,
        @cover_thumbnail,
        @description,
        @publisher,
        @language,
        @published_at,
        @isbn,
        @subjects_json,
        @created_at,
        @updated_at
      )
    `)
    .run({
      id: book.id,
      shelf_id: book.shelfId,
      content_fingerprint: book.contentFingerprint,
      title: book.title,
      author: book.author,
      cover: book.cover,
      cover_thumbnail: book.coverThumbnail,
      description: book.description,
      publisher: book.publisher,
      language: book.language,
      published_at: book.publishedAt,
      isbn: book.isbn,
      subjects_json: JSON.stringify(book.subjects),
      created_at: book.createdAt,
      updated_at: book.updatedAt,
    });

  return book;
}

export function updateBookFromScan(
  id: string,
  input: {
    title: string;
    author: string;
    cover: string;
    coverThumbnail: string;
    description: string;
    publisher: string;
    language: string;
    publishedAt: string;
    isbn: string;
    subjects: string[];
  },
) {
  const updatedAt = new Date().toISOString();

  database
    .prepare(`
      UPDATE books
      SET title = @title,
          author = @author,
          cover = @cover,
          cover_thumbnail = @cover_thumbnail,
          description = @description,
          publisher = @publisher,
          language = @language,
          published_at = @published_at,
          isbn = @isbn,
          subjects_json = @subjects_json,
          updated_at = @updated_at
      WHERE id = @id
    `)
    .run({
      id,
      title: input.title,
      author: input.author,
      cover: input.cover,
      cover_thumbnail: input.coverThumbnail,
      description: input.description,
      publisher: input.publisher,
      language: input.language,
      published_at: input.publishedAt,
      isbn: input.isbn,
      subjects_json: JSON.stringify(input.subjects),
      updated_at: updatedAt,
    });
}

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

export function createBookFile(input: {
  bookId: string;
  shelfId: string;
  storedPath: string;
  sourceType: BookFileSourceType;
  fileName: string;
  fileSize: number;
  fileMtime: number;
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
      content_fingerprint: input.contentFingerprint,
      last_scanned_at: input.lastScannedAt,
      updated_at: updatedAt,
    });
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

export function listCatalogBooks() {
  const rows = database
    .prepare(`
      SELECT
        b.id,
        b.shelf_id,
        b.title,
        b.author,
        b.cover,
        b.cover_thumbnail,
        b.description,
        b.publisher,
        b.language,
        b.published_at,
        b.isbn,
        b.subjects_json,
        b.updated_at
      FROM books b
      WHERE EXISTS (
        SELECT 1
        FROM book_files f
        WHERE f.book_id = b.id
          AND f.is_missing = 0
      )
      ORDER BY datetime(b.updated_at) DESC, b.id DESC
    `)
    .all() as CatalogBookRow[];

  return rows.map((row) => mapCatalogBookRow(row));
}

export function getCatalogBookById(bookId: string) {
  const row = database
    .prepare(`
      SELECT
        b.id,
        b.shelf_id,
        b.title,
        b.author,
        b.cover,
        b.cover_thumbnail,
        b.description,
        b.publisher,
        b.language,
        b.published_at,
        b.isbn,
        b.subjects_json,
        b.updated_at
      FROM books b
      WHERE b.id = ?
        AND EXISTS (
          SELECT 1
          FROM book_files f
          WHERE f.book_id = b.id
            AND f.is_missing = 0
        )
      LIMIT 1
    `)
    .get(bookId) as BookSummaryRow | undefined;

  return row ? mapCatalogBookRow(row) : null;
}

export function searchCatalogBooks(query: string, limit: number) {
  const normalizedQuery = query.trim().toLowerCase();

  if (normalizedQuery.length < 2) {
    return [];
  }

  const boundedLimit = Math.min(Math.max(Math.trunc(limit), 1), 20);
  const escapedQuery = escapeSqlLikePattern(normalizedQuery);
  const containsPattern = `%${escapedQuery}%`;
  const prefixPattern = `${escapedQuery}%`;
  const rows = database
    .prepare(`
      SELECT
        b.id,
        b.shelf_id,
        b.title,
        b.author,
        b.cover,
        b.cover_thumbnail,
        b.description,
        b.publisher,
        b.language,
        b.published_at,
        b.isbn,
        b.subjects_json,
        b.updated_at
      FROM books b
      WHERE EXISTS (
        SELECT 1
        FROM book_files f
        WHERE f.book_id = b.id
          AND f.is_missing = 0
      )
        AND (
          LOWER(b.title) LIKE @containsPattern ESCAPE '\\'
          OR LOWER(b.author) LIKE @containsPattern ESCAPE '\\'
          OR LOWER(b.description) LIKE @containsPattern ESCAPE '\\'
          OR LOWER(b.isbn) LIKE @containsPattern ESCAPE '\\'
          OR LOWER(b.subjects_json) LIKE @containsPattern ESCAPE '\\'
        )
      ORDER BY
        CASE
          WHEN LOWER(b.title) LIKE @prefixPattern ESCAPE '\\' THEN 0
          WHEN LOWER(b.title) LIKE @containsPattern ESCAPE '\\' THEN 1
          WHEN LOWER(b.author) LIKE @containsPattern ESCAPE '\\' THEN 2
          WHEN LOWER(b.subjects_json) LIKE @containsPattern ESCAPE '\\' THEN 3
          WHEN LOWER(b.isbn) LIKE @containsPattern ESCAPE '\\' THEN 3
          ELSE 4
        END,
        LOWER(b.title) ASC,
        b.id ASC
      LIMIT @limit
    `)
    .all({
      containsPattern,
      limit: boundedLimit,
      prefixPattern,
    }) as CatalogBookRow[];

  return rows.map((row) => toCatalogLibraryBookRecord(mapCatalogBookRow(row)));
}

export function listRecentCatalogBooks(limit: number) {
  return listCatalogBooks()
    .slice(0, limit)
    .map((book) => ({...book, added: formatRelativeTime(book.updatedAt)} satisfies RecentCatalogBookRecord));
}

export function toCatalogLibraryBookRecord(book: CatalogBookRecord): CatalogLibraryBookRecord {
  return {
    id: book.id,
    title: book.title,
    author: book.author,
    cover: book.cover,
    coverThumbnail: book.coverThumbnail,
    description: book.description,
    publisher: book.publisher,
    language: book.language,
    publishedAt: book.publishedAt,
    isbn: book.isbn,
    subjects: book.subjects,
  };
}

function mapBookRow(row: BookRow): BookRecord {
  return {
    id: row.id,
    shelfId: row.shelf_id,
    contentFingerprint: row.content_fingerprint,
    title: row.title,
    author: row.author,
    cover: row.cover,
    coverThumbnail: row.cover_thumbnail,
    description: row.description,
    publisher: row.publisher,
    language: row.language,
    publishedAt: row.published_at,
    isbn: row.isbn,
    subjects: parseSubjectsJson(row.subjects_json),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapBookFileRow(row: BookFileRow): BookFileRecord {
  return {
    id: row.id,
    bookId: row.book_id,
    shelfId: row.shelf_id,
    storedPath: row.stored_path,
    sourceType: row.source_type,
    fileName: row.file_name,
    fileSize: row.file_size,
    fileMtime: row.file_mtime,
    contentFingerprint: row.content_fingerprint,
    isMissing: row.is_missing === 1,
    lastScannedAt: row.last_scanned_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapCatalogBookRow(row: CatalogBookRow): CatalogBookRecord {
  return {
    id: row.id,
    shelfId: row.shelf_id,
    title: row.title,
    author: row.author || 'Unknown author',
    cover: row.cover,
    coverThumbnail: row.cover_thumbnail || undefined,
    description: row.description || undefined,
    publisher: row.publisher || undefined,
    language: row.language || undefined,
    publishedAt: row.published_at || undefined,
    isbn: row.isbn || undefined,
    subjects: parseSubjectsJson(row.subjects_json),
    updatedAt: row.updated_at,
  };
}

function parseSubjectsJson(value: string) {
  try {
    const subjects = JSON.parse(value) as unknown;

    if (Array.isArray(subjects)) {
      return subjects.filter((subject): subject is string => typeof subject === 'string');
    }
  } catch {
    return [];
  }

  return [];
}

function escapeSqlLikePattern(value: string) {
  return value.replace(/[\\%_]/g, (character) => `\\${character}`);
}

export function formatRelativeTime(updatedAt: string) {
  const deltaMs = Date.now() - Date.parse(updatedAt);
  const minutes = Math.max(1, Math.floor(deltaMs / (1000 * 60)));

  if (minutes < 60) {
    return `${minutes} minute${minutes === 1 ? '' : 's'} ago`;
  }

  const hours = Math.floor(minutes / 60);

  if (hours < 24) {
    return `${hours} hour${hours === 1 ? '' : 's'} ago`;
  }

  const days = Math.floor(hours / 24);

  if (days < 7) {
    return `${days} day${days === 1 ? '' : 's'} ago`;
  }

  const weeks = Math.floor(days / 7);
  return `${weeks} week${weeks === 1 ? '' : 's'} ago`;
}
