import {database} from '../database.js';
import {toCatalogLibraryBookRecord} from '../books/catalogBookRepository.js';
import {createLogger} from '../logger.js';
import type {CatalogLibraryBookRecord} from '../types.js';

interface FavoriteBookRow {
  id: string;
  shelf_id: string;
  book_type: CatalogLibraryBookRecord['bookType'];
  is_completed: number;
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
  favorite_created_at: string;
}

interface FavoriteBookRecord extends CatalogLibraryBookRecord {
  favoriteCreatedAt: string;
  shelfId: string;
}

const favoriteBookColumns = `
  b.id,
  b.shelf_id,
  s.book_type,
  EXISTS (
    SELECT 1
    FROM completed_books cb
    WHERE cb.book_id = b.id
  ) AS is_completed,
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
  fb.created_at AS favorite_created_at
`;

const listFavoriteBooksStatement = database.prepare(`
  SELECT ${favoriteBookColumns}
  FROM favorite_books fb
  JOIN catalog_books b ON b.id = fb.book_id
  JOIN shelves s ON s.id = b.shelf_id
  WHERE EXISTS (
    SELECT 1
    FROM book_files f
    WHERE f.book_id = b.id
      AND f.is_missing = 0
  )
  ORDER BY b.shelf_id ASC, datetime(fb.created_at) DESC, b.id DESC
`);

const upsertFavoriteBookStatement = database.prepare(`
  INSERT INTO favorite_books (book_id, created_at)
  VALUES (?, ?)
  ON CONFLICT(book_id) DO NOTHING
`);
const deleteFavoriteBookStatement = database.prepare(`
  DELETE FROM favorite_books
  WHERE book_id = ?
`);
const favoriteBookLogger = createLogger({component: 'favoriteBookRepository'});

export function addFavoriteBook(bookId: string) {
  const result = upsertFavoriteBookStatement.run(bookId, new Date().toISOString());

  if (result.changes > 0) {
    favoriteBookLogger.info({bookId}, 'Added favorite book');
  }
}

export function removeFavoriteBook(bookId: string) {
  const result = deleteFavoriteBookStatement.run(bookId);

  if (result.changes > 0) {
    favoriteBookLogger.info({bookId}, 'Removed favorite book');
  }
}

export function listFavoriteBooksByShelfId() {
  const rows = listFavoriteBooksStatement.all() as FavoriteBookRow[];
  const favoriteBooksByShelfId = new Map<string, CatalogLibraryBookRecord[]>();

  for (const favoriteBook of rows.map(mapFavoriteBookRow)) {
    const shelfBooks = favoriteBooksByShelfId.get(favoriteBook.shelfId) ?? [];
    shelfBooks.push(favoriteBook);
    favoriteBooksByShelfId.set(favoriteBook.shelfId, shelfBooks);
  }

  return favoriteBooksByShelfId;
}

function mapFavoriteBookRow(row: FavoriteBookRow): FavoriteBookRecord {
  return {
    ...toCatalogLibraryBookRecord({
      author: row.author || 'Unknown author',
      cover: row.cover,
      coverThumbnail: row.cover_thumbnail || undefined,
      bookType: row.book_type,
      description: row.description || undefined,
      id: row.id,
      isCompleted: row.is_completed === 1,
      isFavorite: true,
      isbn: row.isbn || undefined,
      language: row.language || undefined,
      publishedAt: row.published_at || undefined,
      publisher: row.publisher || undefined,
      serialUrl: row.serial_url || undefined,
      serialStartedAt: row.serial_started_at || undefined,
      serialUpdatedAt: row.serial_updated_at || undefined,
      shelfId: row.shelf_id,
      subjects: parseSubjectsJson(row.subjects_json),
      title: row.title,
      updatedAt: row.updated_at,
    }),
    favoriteCreatedAt: row.favorite_created_at,
    shelfId: row.shelf_id,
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
