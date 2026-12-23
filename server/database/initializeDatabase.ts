import fs from 'node:fs';
import path from 'node:path';

import Database from 'better-sqlite3';

import {createLogger} from '../logger.js';
import {runDatabaseMigrations} from './migrations.js';
import {createDatabaseSchema} from './schema.js';

const databaseLogger = createLogger({component: 'database'});

export function initializeDatabase(databasePath: string) {
  databaseLogger.info({databasePath}, 'Initializing database');

  try {
    fs.mkdirSync(path.dirname(databasePath), {recursive: true});

    const database = new Database(databasePath);
    database.pragma('foreign_keys = ON');
    createDatabaseSchema(database);
    const migrationReport = runDatabaseMigrations(database);

    database.exec(`
      CREATE VIEW IF NOT EXISTS catalog_books AS SELECT
        b.id, b.shelf_id, b.cover, b.cover_thumbnail, b.updated_at,
        b.serial_url, b.serial_started_at, b.serial_updated_at,
        coalesce(json_extract(c.metadata, '$.title'), b.title) AS title,
        coalesce(json_extract(c.metadata, '$.author'), b.author) AS author,
        coalesce(json_extract(c.metadata, '$.description'), b.description) AS description,
        coalesce(json_extract(c.metadata, '$.publisher'), b.publisher) AS publisher,
        coalesce(json_extract(c.metadata, '$.language'), b.language) AS language,
        coalesce(json_extract(c.metadata, '$.publishedAt'), b.published_at) AS published_at,
        coalesce(json_extract(c.metadata, '$.isbn'), b.isbn) AS isbn,
        coalesce(json_extract(c.metadata, '$.subjects'), b.subjects_json) AS subjects_json
      FROM books b LEFT JOIN book_companions c ON c.book_id = b.id
    `);
    databaseLogger.info({databasePath, ...migrationReport}, 'Database initialized');

    return database;
  } catch (error) {
    databaseLogger.error({databasePath, err: error}, 'Failed to initialize database');
    throw error;
  }
}
