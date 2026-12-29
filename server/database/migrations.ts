import type Database from 'better-sqlite3';

import {backfillReadingProgressContentRevisions} from '../library/readingProgressMigration.js';
import {migrateMangaBooksToPerVolumeModel} from '../manga/mangaBookModelMigration.js';
import {runInDatabaseTransaction} from './transaction.js';

export interface DatabaseMigrationReport {
  addedColumns: string[];
  backfilledReadingProgressCount: number;
  backfilledSeriesCompanions: number;
  migratedCompletedMangaVolumes: number;
  migratedMangaBooks: number;
  migratedNotificationTypes: boolean;
  migratedShelfBookTypes: number;
  splitMangaVolumes: number;
}

export function runDatabaseMigrations(database: Database.Database): DatabaseMigrationReport {
  return runInDatabaseTransaction(database, () => {
    const addedColumns = [
      ...ensureBooksTableColumns(database).map((column) => `books.${column}`),
      ...ensureBookFilesTableColumns(database).map((column) => `book_files.${column}`),
      ...ensureReadingProgressTableColumns(database).map((column) => `reading_progress.${column}`),
      ...ensureTrackingUpdateCheckColumns(database).map((column) => `tracking_update_checks.${column}`),
      ...ensureTrackingDownloadJobColumns(database).map((column) => `tracking_download_jobs.${column}`),
    ];
    const migratedNotificationTypes = migrateNotificationTypes(database);
    const migratedShelfBookTypes = migrateShelfBookTypes(database);
    const migratedCompletedMangaVolumes = migrateCompletedMangaVolumes(database);
    const mangaMigration = migrateMangaBooksToPerVolumeModel(database);
    const backfilledReadingProgressCount = backfillReadingProgressContentRevisions(database);

    return {
      addedColumns,
      backfilledReadingProgressCount,
      backfilledSeriesCompanions: mangaMigration.backfilledSeriesCompanions,
      migratedCompletedMangaVolumes,
      migratedMangaBooks: mangaMigration.migratedMangaBooks,
      migratedNotificationTypes,
      migratedShelfBookTypes,
      splitMangaVolumes: mangaMigration.splitMangaVolumes,
    };
  });
}

function ensureBookFilesTableColumns(database: Database.Database) {
  return ensureTableColumns(database, 'book_files', [
    {name: 'page_count', definition: 'INTEGER NOT NULL DEFAULT 0'},
  ]);
}

function ensureReadingProgressTableColumns(database: Database.Database) {
  return ensureTableColumns(database, 'reading_progress', [
    {name: 'chapter_title', definition: "TEXT NOT NULL DEFAULT ''"},
    {name: 'content_revision', definition: "TEXT NOT NULL DEFAULT ''"},
  ]);
}

function ensureTrackingUpdateCheckColumns(database: Database.Database) {
  return ensureTableColumns(database, 'tracking_update_checks', [
    {name: 'failure_count', definition: 'INTEGER NOT NULL DEFAULT 0'},
  ]);
}

function ensureTrackingDownloadJobColumns(database: Database.Database) {
  return ensureTableColumns(database, 'tracking_download_jobs', [
    {name: 'downloaded_episode_count', definition: 'INTEGER NOT NULL DEFAULT 0'},
    {name: 'total_episode_count', definition: 'INTEGER NOT NULL DEFAULT 0'},
  ]);
}

function ensureBooksTableColumns(database: Database.Database) {
  return ensureTableColumns(database, 'books', [
    {name: 'cover_thumbnail', definition: "TEXT NOT NULL DEFAULT ''"},
    {name: 'publisher', definition: "TEXT NOT NULL DEFAULT ''"},
    {name: 'language', definition: "TEXT NOT NULL DEFAULT ''"},
    {name: 'published_at', definition: "TEXT NOT NULL DEFAULT ''"},
    {name: 'isbn', definition: "TEXT NOT NULL DEFAULT ''"},
    {name: 'serial_url', definition: "TEXT NOT NULL DEFAULT ''"},
    {name: 'serial_started_at', definition: "TEXT NOT NULL DEFAULT ''"},
    {name: 'serial_updated_at', definition: "TEXT NOT NULL DEFAULT ''"},
    {name: 'subjects_json', definition: "TEXT NOT NULL DEFAULT '[]'"},
  ]);
}

function ensureTableColumns(
  database: Database.Database,
  tableName: string,
  requiredColumns: ReadonlyArray<{name: string; definition: string}>,
) {
  const existingColumns = new Set(
    (database.prepare(`PRAGMA table_info(${tableName})`).all() as Array<{name: string}>)
      .map((column) => column.name),
  );
  const addedColumns: string[] = [];

  for (const column of requiredColumns) {
    if (existingColumns.has(column.name)) {
      continue;
    }

    database.exec(`ALTER TABLE ${tableName} ADD COLUMN ${column.name} ${column.definition}`);
    addedColumns.push(column.name);
  }

  return addedColumns;
}

function migrateNotificationTypes(database: Database.Database) {
  const row = database
    .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'notifications'")
    .get() as {sql: string} | undefined;

  if (!row || row.sql.includes('tracking-update')) {
    return false;
  }

  database.exec(`
    DROP INDEX IF EXISTS idx_notifications_created_at;
    DROP INDEX IF EXISTS idx_notifications_read_at;
    DROP INDEX IF EXISTS idx_notifications_expires_at;
    DROP INDEX IF EXISTS idx_notifications_type_related;

    ALTER TABLE notifications RENAME TO notifications_legacy;

    CREATE TABLE notifications (
      id TEXT PRIMARY KEY,
      type TEXT NOT NULL CHECK (type IN ('shelf-scan', 'metadata-scrape', 'shelf-upload', 'tracking-update')),
      severity TEXT NOT NULL CHECK (severity IN ('success', 'warning', 'error', 'info')),
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      data_json TEXT NOT NULL DEFAULT '{}',
      related_id TEXT,
      read_at TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      expires_at TEXT NOT NULL
    );

    INSERT INTO notifications (
      id, type, severity, title, message, data_json, related_id, read_at, created_at, expires_at
    )
    SELECT
      id, type, severity, title, message, data_json, related_id, read_at, created_at, expires_at
    FROM notifications_legacy;

    DROP TABLE notifications_legacy;

    CREATE INDEX IF NOT EXISTS idx_notifications_created_at ON notifications (created_at);
    CREATE INDEX IF NOT EXISTS idx_notifications_read_at ON notifications (read_at);
    CREATE INDEX IF NOT EXISTS idx_notifications_expires_at ON notifications (expires_at);
    CREATE UNIQUE INDEX IF NOT EXISTS idx_notifications_type_related
      ON notifications (type, related_id)
      WHERE related_id IS NOT NULL;
  `);

  return true;
}

function migrateShelfBookTypes(database: Database.Database) {
  const novelResult = database
    .prepare("UPDATE shelves SET book_type = 'NovelPublished' WHERE book_type = 'Novel'")
    .run();
  const comicResult = database
    .prepare("UPDATE shelves SET book_type = 'Manga' WHERE book_type = 'Comic'")
    .run();

  return novelResult.changes + comicResult.changes;
}

function migrateCompletedMangaVolumes(database: Database.Database) {
  const result = database.prepare(`
    INSERT INTO completed_manga_volumes (book_file_id, completed_at)
    SELECT bf.id, cb.completed_at
    FROM completed_books cb
    JOIN books b ON b.id = cb.book_id
    JOIN shelves s ON s.id = b.shelf_id
    JOIN book_files bf ON bf.book_id = b.id AND bf.is_missing = 0
    WHERE s.book_type = 'Manga'
    ON CONFLICT(book_file_id) DO NOTHING
  `).run();

  return result.changes;
}
