import fs from 'node:fs';
import path from 'node:path';

import Database from 'better-sqlite3';

import {dataDirectoryPath} from './dataPaths.js';

const databasePath = path.join(dataDirectoryPath, 'koyomi.sqlite');

function initializeDatabase() {
  fs.mkdirSync(dataDirectoryPath, {recursive: true});

  const database = new Database(databasePath);
  database.pragma('foreign_keys = ON');

  database.exec(`
    CREATE TABLE IF NOT EXISTS shelves (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL UNIQUE COLLATE NOCASE,
      book_type TEXT NOT NULL,
      watched_path TEXT NOT NULL,
      uploads_path TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS books (
      id TEXT PRIMARY KEY,
      shelf_id TEXT NOT NULL,
      content_fingerprint TEXT NOT NULL,
      title TEXT NOT NULL,
      author TEXT NOT NULL,
      cover TEXT NOT NULL DEFAULT '',
      cover_thumbnail TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL,
      publisher TEXT NOT NULL DEFAULT '',
      language TEXT NOT NULL DEFAULT '',
      published_at TEXT NOT NULL DEFAULT '',
      isbn TEXT NOT NULL DEFAULT '',
      subjects_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE (shelf_id, content_fingerprint),
      FOREIGN KEY (shelf_id) REFERENCES shelves(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS book_files (
      id TEXT PRIMARY KEY,
      book_id TEXT NOT NULL,
      shelf_id TEXT NOT NULL,
      stored_path TEXT NOT NULL,
      source_type TEXT NOT NULL CHECK (source_type IN ('upload', 'watch')),
      file_name TEXT NOT NULL,
      file_size INTEGER NOT NULL,
      file_mtime INTEGER NOT NULL,
      content_fingerprint TEXT NOT NULL,
      is_missing INTEGER NOT NULL DEFAULT 0,
      last_scanned_at TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE (shelf_id, stored_path),
      FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE CASCADE,
      FOREIGN KEY (shelf_id) REFERENCES shelves(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_books_shelf_id
      ON books (shelf_id);

    CREATE INDEX IF NOT EXISTS idx_book_files_book_id
      ON book_files (book_id);

    CREATE INDEX IF NOT EXISTS idx_book_files_shelf_missing
      ON book_files (shelf_id, is_missing);
  `);

  ensureBooksTableColumns(database);

  return database;
}

export const database = initializeDatabase();

function ensureBooksTableColumns(database: Database.Database) {
  const existingColumns = new Set(
    (
      database
        .prepare('PRAGMA table_info(books)')
        .all() as Array<{name: string}>
    ).map((column) => column.name),
  );

  const requiredColumns = [
    {name: 'cover_thumbnail', definition: "TEXT NOT NULL DEFAULT ''"},
    {name: 'publisher', definition: "TEXT NOT NULL DEFAULT ''"},
    {name: 'language', definition: "TEXT NOT NULL DEFAULT ''"},
    {name: 'published_at', definition: "TEXT NOT NULL DEFAULT ''"},
    {name: 'isbn', definition: "TEXT NOT NULL DEFAULT ''"},
    {name: 'subjects_json', definition: "TEXT NOT NULL DEFAULT '[]'"},
  ] as const;

  for (const column of requiredColumns) {
    if (existingColumns.has(column.name)) {
      continue;
    }

    database.exec(`ALTER TABLE books ADD COLUMN ${column.name} ${column.definition}`);
  }
}
