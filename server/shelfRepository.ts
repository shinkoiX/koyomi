import {randomUUID} from 'node:crypto';

import {database} from './database.js';
import type {CreateShelfInput, ShelfRecord} from './types.js';

interface ShelfRow {
  id: string;
  name: string;
  book_type: ShelfRecord['bookType'];
  storage_path: string;
  created_at: string;
  updated_at: string;
}

export class DuplicateShelfNameError extends Error {
  constructor() {
    super('A shelf with this name already exists.');
    this.name = 'DuplicateShelfNameError';
  }
}

export function listShelves() {
  const rows = database
    .prepare(`
      SELECT id, name, book_type, storage_path, created_at, updated_at
      FROM shelves
      ORDER BY datetime(created_at) ASC, rowid ASC
    `)
    .all() as ShelfRow[];

  return rows.map(mapShelfRow);
}

export function createShelf(input: CreateShelfInput) {
  const timestamp = new Date().toISOString();
  const shelf: ShelfRecord = {
    id: randomUUID(),
    name: input.name,
    bookType: input.bookType,
    storagePath: input.storagePath,
    createdAt: timestamp,
    updatedAt: timestamp
  };

  try {
    database
      .prepare(`
        INSERT INTO shelves (id, name, book_type, storage_path, created_at, updated_at)
        VALUES (@id, @name, @book_type, @storage_path, @created_at, @updated_at)
      `)
      .run({
        id: shelf.id,
        name: shelf.name,
        book_type: shelf.bookType,
        storage_path: shelf.storagePath,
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

function mapShelfRow(row: ShelfRow): ShelfRecord {
  return {
    id: row.id,
    name: row.name,
    bookType: row.book_type,
    storagePath: row.storage_path,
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
