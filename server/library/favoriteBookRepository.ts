import {database} from '../database.js';
import {catalogVolumeColumns, mapCatalogBookRow, type CatalogBookRow} from '../books/bookRowMappers.js';
import {toCatalogLibraryBookRecord} from '../books/catalogBookRepository.js';
import {createLogger} from '../logger.js';
import type {CatalogLibraryBookRecord} from '../types.js';

interface FavoriteBookRow extends Omit<CatalogBookRow, 'is_favorite'> {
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
  ${catalogVolumeColumns},
  fb.created_at AS favorite_created_at
`;

const listFavoriteBooksStatement = database.prepare(`
  SELECT ${favoriteBookColumns}
  FROM favorite_books fb
  JOIN catalog_books b ON b.id = fb.book_id
  JOIN shelves s ON s.id = b.shelf_id
  LEFT JOIN book_companions c ON c.book_id = b.id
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
    ...toCatalogLibraryBookRecord(mapCatalogBookRow({...row, is_favorite: 1})),
    favoriteCreatedAt: row.favorite_created_at,
    shelfId: row.shelf_id,
  };
}
