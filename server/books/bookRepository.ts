import {randomUUID} from 'node:crypto';

import {database} from '../database.js';
import type {BookRecord} from '../types.js';
import {mapBookRow, type BookRow} from './bookRowMappers.js';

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
        serial_url,
        serial_started_at,
        serial_updated_at,
        subjects_json,
        created_at,
        updated_at
      FROM books
      WHERE shelf_id = ? AND content_fingerprint = ?
    `)
    .get(shelfId, contentFingerprint) as BookRow | undefined;

  return row ? mapBookRow(row) : null;
}

export function getBookById(bookId: string) {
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
        serial_url,
        serial_started_at,
        serial_updated_at,
        subjects_json,
        created_at,
        updated_at
      FROM books
      WHERE id = ?
    `)
    .get(bookId) as BookRow | undefined;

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
        serial_url,
        serial_started_at,
        serial_updated_at,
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
  serialUrl: string;
  serialStartedAt: string;
  serialUpdatedAt: string;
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
    serialUrl: input.serialUrl,
    serialStartedAt: input.serialStartedAt,
    serialUpdatedAt: input.serialUpdatedAt,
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
        serial_url,
        serial_started_at,
        serial_updated_at,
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
        @serial_url,
        @serial_started_at,
        @serial_updated_at,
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
      serial_url: book.serialUrl,
      serial_started_at: book.serialStartedAt,
      serial_updated_at: book.serialUpdatedAt,
      subjects_json: JSON.stringify(book.subjects),
      created_at: book.createdAt,
      updated_at: book.updatedAt,
    });

  return book;
}

export function updateBookFromScan(
  id: string,
  input: {
    contentFingerprint?: string;
    title: string;
    author: string;
    cover: string;
    coverThumbnail: string;
    description: string;
    publisher: string;
    language: string;
    publishedAt: string;
    isbn: string;
    serialUrl: string;
    serialStartedAt: string;
    serialUpdatedAt: string;
    subjects: string[];
  },
) {
  const updatedAt = new Date().toISOString();

  database
    .prepare(`
      UPDATE books
      SET content_fingerprint = COALESCE(@content_fingerprint, content_fingerprint),
          title = @title,
          author = @author,
          cover = @cover,
          cover_thumbnail = @cover_thumbnail,
          description = @description,
          publisher = @publisher,
          language = @language,
          published_at = @published_at,
          isbn = @isbn,
          serial_url = @serial_url,
          serial_started_at = @serial_started_at,
          serial_updated_at = @serial_updated_at,
          subjects_json = @subjects_json,
          updated_at = @updated_at
      WHERE id = @id
    `)
    .run({
      id,
      content_fingerprint: input.contentFingerprint ?? null,
      title: input.title,
      author: input.author,
      cover: input.cover,
      cover_thumbnail: input.coverThumbnail,
      description: input.description,
      publisher: input.publisher,
      language: input.language,
      published_at: input.publishedAt,
      isbn: input.isbn,
      serial_url: input.serialUrl,
      serial_started_at: input.serialStartedAt,
      serial_updated_at: input.serialUpdatedAt,
      subjects_json: JSON.stringify(input.subjects),
      updated_at: updatedAt,
    });
}

export function deleteBook(id: string) {
  const result = database
    .prepare(`
      DELETE FROM books
      WHERE id = ?
    `)
    .run(id);

  if (result.changes === 0) {
    throw new BookNotFoundError();
  }
}

export function deleteOrphanedBooksByShelfId(shelfId: string) {
  const result = database
    .prepare(`
      DELETE FROM books
      WHERE shelf_id = ?
        AND NOT EXISTS (
          SELECT 1
          FROM book_files f
          WHERE f.book_id = books.id
        )
    `)
    .run(shelfId);

  return Number(result.changes);
}

export class BookNotFoundError extends Error {
  constructor() {
    super('Book not found.');
    this.name = 'BookNotFoundError';
  }
}
