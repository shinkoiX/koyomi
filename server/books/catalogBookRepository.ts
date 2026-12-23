import {database} from '../database.js';
import type {
  CatalogBookRecord,
  CatalogLibraryBookRecord,
  RecentCatalogBookRecord,
} from '../types.js';
import {
  catalogVolumeColumns,
  escapeSqlLikePattern,
  mapCatalogBookRow,
  type CatalogBookRow,
} from './bookRowMappers.js';

export function listCatalogBooks() {
  const rows = database
    .prepare(`
      SELECT
        b.id,
        b.shelf_id,
        s.book_type,
        EXISTS (
          SELECT 1
          FROM completed_books cb
          WHERE cb.book_id = b.id
        ) AS is_completed,
        EXISTS (
          SELECT 1
          FROM favorite_books fb
          WHERE fb.book_id = b.id
        ) AS is_favorite,
        b.title,
        b.author,
        b.cover,
        b.cover_thumbnail,
        b.description,
        b.publisher,
        b.language,
        b.published_at,
        b.isbn,
        b.serial_url,
        b.serial_started_at,
        b.serial_updated_at,
        b.subjects_json,
        b.updated_at,
        ${catalogVolumeColumns}
      FROM catalog_books b
      JOIN shelves s ON s.id = b.shelf_id
      LEFT JOIN book_companions c ON c.book_id = b.id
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

export function getCatalogBookById(bookId: string, source: 'catalog' | 'base' = 'catalog') {
  const row = database
    .prepare(`
      SELECT
        b.id,
        b.shelf_id,
        s.book_type,
        EXISTS (
          SELECT 1
          FROM completed_books cb
          WHERE cb.book_id = b.id
        ) AS is_completed,
        EXISTS (
          SELECT 1
          FROM favorite_books fb
          WHERE fb.book_id = b.id
        ) AS is_favorite,
        b.title,
        b.author,
        b.cover,
        b.cover_thumbnail,
        b.description,
        b.publisher,
        b.language,
        b.published_at,
        b.isbn,
        b.serial_url,
        b.serial_started_at,
        b.serial_updated_at,
        b.subjects_json,
        b.updated_at,
        ${catalogVolumeColumns}
      FROM ${source === 'base' ? 'books' : 'catalog_books'} b
      JOIN shelves s ON s.id = b.shelf_id
      LEFT JOIN book_companions c ON c.book_id = b.id
      WHERE b.id = ?
        AND EXISTS (
          SELECT 1
          FROM book_files f
          WHERE f.book_id = b.id
            AND f.is_missing = 0
        )
      LIMIT 1
    `)
    .get(bookId) as CatalogBookRow | undefined;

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
        s.book_type,
        EXISTS (
          SELECT 1
          FROM completed_books cb
          WHERE cb.book_id = b.id
        ) AS is_completed,
        EXISTS (
          SELECT 1
          FROM favorite_books fb
          WHERE fb.book_id = b.id
        ) AS is_favorite,
        b.title,
        b.author,
        b.cover,
        b.cover_thumbnail,
        b.description,
        b.publisher,
        b.language,
        b.published_at,
        b.isbn,
        b.serial_url,
        b.serial_started_at,
        b.serial_updated_at,
        b.subjects_json,
        b.updated_at,
        ${catalogVolumeColumns}
      FROM catalog_books b
      JOIN shelves s ON s.id = b.shelf_id
      LEFT JOIN book_companions c ON c.book_id = b.id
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
          OR LOWER(b.serial_url) LIKE @containsPattern ESCAPE '\\'
          OR LOWER(b.subjects_json) LIKE @containsPattern ESCAPE '\\'
        )
      ORDER BY
        CASE
          WHEN LOWER(b.title) LIKE @prefixPattern ESCAPE '\\' THEN 0
          WHEN LOWER(b.title) LIKE @containsPattern ESCAPE '\\' THEN 1
          WHEN LOWER(b.author) LIKE @containsPattern ESCAPE '\\' THEN 2
          WHEN LOWER(b.subjects_json) LIKE @containsPattern ESCAPE '\\' THEN 3
          WHEN LOWER(b.serial_url) LIKE @containsPattern ESCAPE '\\' THEN 3
          WHEN LOWER(b.isbn) LIKE @containsPattern ESCAPE '\\' THEN 3
          ELSE 4
        END,
        LOWER(COALESCE(c.series_name, b.title)) ASC,
        c.series_position IS NULL, c.series_position,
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
    shelfId: book.shelfId,
    bookType: book.bookType,
    isCompleted: book.isCompleted,
    isFavorite: book.isFavorite,
    title: book.title,
    ...(book.volume && {volume: book.volume}),
    author: book.author,
    cover: book.cover,
    coverThumbnail: book.coverThumbnail,
    description: book.description,
    publisher: book.publisher,
    language: book.language,
    publishedAt: book.publishedAt,
    isbn: book.isbn,
    serialUrl: book.serialUrl,
    serialStartedAt: book.serialStartedAt,
    serialUpdatedAt: book.serialUpdatedAt,
    subjects: book.subjects,
  };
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
