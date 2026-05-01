import {randomUUID} from 'node:crypto';

import {database} from '../database.js';
import type {CreateShelfInput, ShelfRecord, UpdateShelfInput} from '../types.js';

interface ShelfRow {
  id: string;
  name: string;
  book_type: ShelfRecord['bookType'];
  watched_path: string;
  uploads_path: string;
  created_at: string;
  updated_at: string;
}

export class DuplicateShelfNameError extends Error {
  constructor() {
    super('A shelf with this name already exists.');
    this.name = 'DuplicateShelfNameError';
  }
}

export class ShelfNotFoundError extends Error {
  constructor() {
    super('Shelf not found.');
    this.name = 'ShelfNotFoundError';
  }
}

export function listShelves() {
  const rows = database
    .prepare(`
      SELECT id, name, book_type, watched_path, uploads_path, created_at, updated_at
      FROM shelves
      ORDER BY datetime(created_at) ASC, rowid ASC
    `)
    .all() as ShelfRow[];

  return rows.map(mapShelfRow);
}

export function getShelfById(id: string) {
  const row = database
    .prepare(`
      SELECT id, name, book_type, watched_path, uploads_path, created_at, updated_at
      FROM shelves
      WHERE id = ?
    `)
    .get(id) as ShelfRow | undefined;

  return row ? mapShelfRow(row) : null;
}

export function createShelf(input: CreateShelfInput) {
  const timestamp = new Date().toISOString();
  const shelf: ShelfRecord = {
    id: randomUUID(),
    name: input.name,
    bookType: input.bookType,
    watchedPath: input.watchedPath,
    uploadsPath: input.uploadsPath,
    createdAt: timestamp,
    updatedAt: timestamp
  };

  try {
    database
      .prepare(`
        INSERT INTO shelves (id, name, book_type, watched_path, uploads_path, created_at, updated_at)
        VALUES (@id, @name, @book_type, @watched_path, @uploads_path, @created_at, @updated_at)
      `)
      .run({
        id: shelf.id,
        name: shelf.name,
        book_type: shelf.bookType,
        watched_path: shelf.watchedPath,
        uploads_path: shelf.uploadsPath,
        created_at: shelf.createdAt,
        updated_at: shelf.updatedAt
      });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new DuplicateShelfNameError();
    }

    throw error;
  }

  return shelf;
}

export function updateShelf(id: string, input: UpdateShelfInput) {
  const existingShelf = database
    .prepare(`
      SELECT id, name, book_type, watched_path, uploads_path, created_at, updated_at
      FROM shelves
      WHERE id = ?
    `)
    .get(id) as ShelfRow | undefined;

  if (!existingShelf) {
    throw new ShelfNotFoundError();
  }

  const shelf: ShelfRecord = {
    id,
    name: input.name,
    bookType: input.bookType,
    watchedPath: input.watchedPath,
    uploadsPath: input.uploadsPath,
    createdAt: existingShelf.created_at,
    updatedAt: new Date().toISOString(),
  };

  try {
    const result = database
      .prepare(`
        UPDATE shelves
        SET name = @name,
            book_type = @book_type,
            watched_path = @watched_path,
            uploads_path = @uploads_path,
            updated_at = @updated_at
        WHERE id = @id
      `)
      .run({
        id: shelf.id,
        name: shelf.name,
        book_type: shelf.bookType,
        watched_path: shelf.watchedPath,
        uploads_path: shelf.uploadsPath,
        updated_at: shelf.updatedAt,
      });

    if (result.changes === 0) {
      throw new ShelfNotFoundError();
    }
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new DuplicateShelfNameError();
    }

    throw error;
  }

  return shelf;
}

export function deleteShelf(id: string) {
  const result = database
    .prepare(`
      DELETE FROM shelves
      WHERE id = ?
    `)
    .run(id);

  if (result.changes === 0) {
    throw new ShelfNotFoundError();
  }
}

function mapShelfRow(row: ShelfRow): ShelfRecord {
  return {
    id: row.id,
    name: row.name,
    bookType: row.book_type,
    watchedPath: row.watched_path,
    uploadsPath: row.uploads_path,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function isUniqueConstraintError(error: unknown) {
  if (!(error instanceof Error)) {
    return false;
  }

  const databaseError = error as Error & {code?: string};

  return databaseError.code === 'SQLITE_CONSTRAINT_UNIQUE' || error.message.includes('UNIQUE');
}
