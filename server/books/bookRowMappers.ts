import {volumeInfo} from './volumeLabels.js';
import type {
  BookFileRecord,
  BookFileSourceType,
  BookRecord,
  CatalogBookRecord,
  ShelfRecord,
} from '../types.js';

export interface BookRow {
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
  serial_url: string;
  serial_started_at: string;
  serial_updated_at: string;
  subjects_json: string;
  created_at: string;
  updated_at: string;
}

export interface BookFileRow {
  id: string;
  book_id: string;
  shelf_id: string;
  stored_path: string;
  source_type: BookFileSourceType;
  file_name: string;
  file_size: number;
  file_mtime: number;
  page_count: number;
  content_fingerprint: string;
  is_missing: number;
  last_scanned_at: string;
  created_at: string;
  updated_at: string;
}

export const catalogVolumeColumns = `
  c.series_name, c.series_position,
  s.book_type = 'Manga' AND EXISTS (
    SELECT 1 FROM book_files v WHERE v.book_id = b.id AND v.is_missing = 0 LIMIT 1 OFFSET 1
  ) AS is_manga_series
`;

export interface CatalogBookRow {
  series_name: string | null;
  series_position: number | null;
  is_manga_series: number;
  id: string;
  shelf_id: string;
  book_type: ShelfRecord['bookType'];
  is_completed: number;
  is_favorite: number;
  title: string;
  author: string;
  cover: string;
  cover_thumbnail: string;
  description: string;
  publisher: string;
  language: string;
  published_at: string;
  isbn: string;
  serial_url: string;
  serial_started_at: string;
  serial_updated_at: string;
  subjects_json: string;
  updated_at: string;
}

export function mapBookRow(row: BookRow): BookRecord {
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
    serialUrl: row.serial_url,
    serialStartedAt: row.serial_started_at,
    serialUpdatedAt: row.serial_updated_at,
    subjects: parseSubjectsJson(row.subjects_json),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapBookFileRow(row: BookFileRow): BookFileRecord {
  return {
    id: row.id,
    bookId: row.book_id,
    shelfId: row.shelf_id,
    storedPath: row.stored_path,
    sourceType: row.source_type,
    fileName: row.file_name,
    fileSize: row.file_size,
    fileMtime: row.file_mtime,
    pageCount: row.page_count,
    contentFingerprint: row.content_fingerprint,
    isMissing: row.is_missing === 1,
    lastScannedAt: row.last_scanned_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapCatalogBookRow(row: CatalogBookRow): CatalogBookRecord {
  const volume = row.is_manga_series ? undefined : volumeInfo({
    title: row.title,
    position: row.series_position,
    seriesName: row.series_name,
  });
  return {
    ...(volume && {volume}),
    id: row.id,
    shelfId: row.shelf_id,
    bookType: row.book_type,
    isCompleted: row.is_completed === 1,
    isFavorite: row.is_favorite === 1,
    title: row.title,
    author: row.author || 'Unknown author',
    cover: row.cover,
    coverThumbnail: row.cover_thumbnail || undefined,
    description: row.description || undefined,
    publisher: row.publisher || undefined,
    language: row.language || undefined,
    publishedAt: row.published_at || undefined,
    isbn: row.isbn || undefined,
    serialUrl: row.serial_url || undefined,
    serialStartedAt: row.serial_started_at || undefined,
    serialUpdatedAt: row.serial_updated_at || undefined,
    subjects: parseSubjectsJson(row.subjects_json),
    updatedAt: row.updated_at,
  };
}

export function parseSubjectsJson(value: string) {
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

export function escapeSqlLikePattern(value: string) {
  return value.replace(/[\\%_]/g, (character) => `\\${character}`);
}
