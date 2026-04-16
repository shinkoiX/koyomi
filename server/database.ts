import fs from 'node:fs';
import path from 'node:path';

import Database from 'better-sqlite3';

const dataDirectoryPath = path.resolve(process.cwd(), 'data');
const databasePath = path.join(dataDirectoryPath, 'koyomi.sqlite');

function initializeDatabase() {
  fs.mkdirSync(dataDirectoryPath, {recursive: true});

  const database = new Database(databasePath);

  database.exec(`
    CREATE TABLE IF NOT EXISTS shelves (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL UNIQUE COLLATE NOCASE,
      book_type TEXT NOT NULL,
      watched_path TEXT NOT NULL,
      uploads_path TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )
  `);

  return database;
}

export const database = initializeDatabase();
