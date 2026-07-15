import fs from 'node:fs';
import path from 'node:path';

import Database from 'better-sqlite3';

import {dataDirectoryPath} from './dataPaths.js';
import {backfillReadingProgressContentRevisions} from './library/readingProgressMigration.js';
import {createLogger} from './logger.js';

const databasePath = path.join(dataDirectoryPath, 'koyomi.sqlite');
const databaseLogger = createLogger({component: 'database'});

function initializeDatabase() {
  databaseLogger.info({dataDirectoryPath, databasePath}, 'Initializing database');

  try {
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
        serial_url TEXT NOT NULL DEFAULT '',
        serial_started_at TEXT NOT NULL DEFAULT '',
        serial_updated_at TEXT NOT NULL DEFAULT '',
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
        page_count INTEGER NOT NULL DEFAULT 0,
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

      CREATE TABLE IF NOT EXISTS app_settings (
        key TEXT PRIMARY KEY,
        value_json TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS auth_sessions (
        token_hash TEXT PRIMARY KEY,
        username TEXT NOT NULL,
        display_name TEXT NOT NULL,
        issued_at TEXT NOT NULL,
        expires_at TEXT NOT NULL,
        revoked_at TEXT NOT NULL DEFAULT ''
      );

      CREATE INDEX IF NOT EXISTS idx_auth_sessions_expires_at
        ON auth_sessions (expires_at);

      CREATE TABLE IF NOT EXISTS reading_progress (
        book_id TEXT PRIMARY KEY,
        content_revision TEXT NOT NULL,
        chapter_id TEXT NOT NULL,
        chapter_title TEXT NOT NULL DEFAULT '',
        paragraph_index INTEGER NOT NULL,
        paragraph_offset_px REAL NOT NULL,
        chapter_progress REAL NOT NULL,
        book_progress REAL NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_reading_progress_updated_at
        ON reading_progress (updated_at);

      CREATE TABLE IF NOT EXISTS completed_books (
        book_id TEXT PRIMARY KEY,
        completed_at TEXT NOT NULL,
        FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS completed_manga_volumes (
        book_file_id TEXT PRIMARY KEY,
        completed_at TEXT NOT NULL,
        FOREIGN KEY (book_file_id) REFERENCES book_files(id) ON DELETE CASCADE
      );

      INSERT INTO completed_manga_volumes (book_file_id, completed_at)
      SELECT bf.id, cb.completed_at
      FROM completed_books cb
      JOIN books b ON b.id = cb.book_id
      JOIN shelves s ON s.id = b.shelf_id
      JOIN book_files bf ON bf.book_id = b.id AND bf.is_missing = 0
      WHERE s.book_type = 'Manga'
      ON CONFLICT(book_file_id) DO NOTHING;

      CREATE TABLE IF NOT EXISTS favorite_books (
        book_id TEXT PRIMARY KEY,
        created_at TEXT NOT NULL,
        FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_favorite_books_created_at
        ON favorite_books (created_at);

      CREATE TABLE IF NOT EXISTS book_metadata_identities (
        book_id TEXT NOT NULL,
        source_id TEXT NOT NULL,
        external_id TEXT NOT NULL,
        external_url TEXT NOT NULL DEFAULT '',
        isbn TEXT NOT NULL DEFAULT '',
        matched_title TEXT NOT NULL DEFAULT '',
        matched_author TEXT NOT NULL DEFAULT '',
        confidence REAL NOT NULL DEFAULT 0,
        updated_at TEXT NOT NULL,
        PRIMARY KEY (book_id, source_id),
        FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_book_metadata_identities_source_external
        ON book_metadata_identities (source_id, external_id);

      CREATE TABLE IF NOT EXISTS tracking_subscriptions (
        id TEXT PRIMARY KEY,
        plugin_id TEXT NOT NULL,
        external_id TEXT NOT NULL,
        external_url TEXT NOT NULL,
        title TEXT NOT NULL,
        shelf_id TEXT NOT NULL,
        book_id TEXT,
        enabled INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        UNIQUE (plugin_id, external_id),
        FOREIGN KEY (shelf_id) REFERENCES shelves(id) ON DELETE CASCADE,
        FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_tracking_subscriptions_plugin
        ON tracking_subscriptions (plugin_id, enabled);

      CREATE INDEX IF NOT EXISTS idx_tracking_subscriptions_shelf
        ON tracking_subscriptions (shelf_id);

      CREATE TABLE IF NOT EXISTS tracking_update_checks (
        subscription_id TEXT PRIMARY KEY,
        last_checked_at TEXT NOT NULL DEFAULT '',
        remote_updated_at TEXT NOT NULL DEFAULT '',
        local_updated_at TEXT NOT NULL DEFAULT '',
        pending_episode_count INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL CHECK (status IN ('never', 'checked', 'update-found', 'download-started', 'error')),
        error TEXT NOT NULL DEFAULT '',
        failure_count INTEGER NOT NULL DEFAULT 0,
        last_download_job_id TEXT NOT NULL DEFAULT '',
        updated_at TEXT NOT NULL,
        FOREIGN KEY (subscription_id) REFERENCES tracking_subscriptions(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_tracking_update_checks_status
        ON tracking_update_checks (status, updated_at);

      CREATE TABLE IF NOT EXISTS tracking_download_jobs (
        id TEXT PRIMARY KEY,
        plugin_id TEXT NOT NULL,
        subscription_id TEXT NOT NULL,
        status TEXT NOT NULL CHECK (status IN ('pending', 'running', 'completed', 'error')),
        error TEXT NOT NULL DEFAULT '',
        output_path TEXT NOT NULL DEFAULT '',
        downloaded_episode_count INTEGER NOT NULL DEFAULT 0,
        total_episode_count INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        completed_at TEXT NOT NULL DEFAULT '',
        FOREIGN KEY (subscription_id) REFERENCES tracking_subscriptions(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_tracking_download_jobs_subscription
        ON tracking_download_jobs (subscription_id, created_at);

      CREATE TABLE IF NOT EXISTS metadata_scrape_jobs (
        id TEXT PRIMARY KEY,
        source_id TEXT NOT NULL,
        status TEXT NOT NULL CHECK (status IN ('pending', 'running', 'completed')),
        total_count INTEGER NOT NULL,
        completed_count INTEGER NOT NULL DEFAULT 0,
        applied_count INTEGER NOT NULL DEFAULT 0,
        error_count INTEGER NOT NULL DEFAULT 0,
        skipped_count INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        completed_at TEXT NOT NULL DEFAULT '',
        expires_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_metadata_scrape_jobs_created_at
        ON metadata_scrape_jobs (created_at);

      CREATE INDEX IF NOT EXISTS idx_metadata_scrape_jobs_expires_at
        ON metadata_scrape_jobs (expires_at);

      CREATE TABLE IF NOT EXISTS metadata_scrape_job_items (
        id TEXT PRIMARY KEY,
        job_id TEXT NOT NULL,
        book_file_id TEXT NOT NULL,
        book_id TEXT NOT NULL,
        file_name TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL CHECK (status IN ('pending', 'running', 'applied', 'error', 'skipped')),
        error TEXT NOT NULL DEFAULT '',
        previous_metadata_json TEXT NOT NULL,
        scraped_metadata_json TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        completed_at TEXT NOT NULL DEFAULT '',
        FOREIGN KEY (job_id) REFERENCES metadata_scrape_jobs(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_metadata_scrape_job_items_job_id
        ON metadata_scrape_job_items (job_id);

      CREATE INDEX IF NOT EXISTS idx_metadata_scrape_job_items_book_file_id
        ON metadata_scrape_job_items (book_file_id);

      CREATE TABLE IF NOT EXISTS translation_cache (
        cache_key TEXT PRIMARY KEY,
        provider TEXT NOT NULL,
        base_url TEXT NOT NULL,
        model TEXT NOT NULL,
        prompt TEXT NOT NULL,
        selected_text TEXT NOT NULL,
        selected_text_hash TEXT NOT NULL,
        translated_text TEXT NOT NULL,
        created_at TEXT NOT NULL,
        expires_at TEXT NOT NULL,
        last_hit_at TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_translation_cache_expires_at
        ON translation_cache (expires_at);

      CREATE TABLE IF NOT EXISTS notifications (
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

      CREATE INDEX IF NOT EXISTS idx_notifications_created_at
        ON notifications (created_at);

      CREATE INDEX IF NOT EXISTS idx_notifications_read_at
        ON notifications (read_at);

      CREATE INDEX IF NOT EXISTS idx_notifications_expires_at
        ON notifications (expires_at);

      CREATE UNIQUE INDEX IF NOT EXISTS idx_notifications_type_related
        ON notifications (type, related_id)
        WHERE related_id IS NOT NULL;
    `);

    const addedColumns = [
      ...ensureBooksTableColumns(database).map((column) => `books.${column}`),
      ...ensureBookFilesTableColumns(database).map((column) => `book_files.${column}`),
      ...ensureReadingProgressTableColumns(database).map((column) => `reading_progress.${column}`),
      ...ensureTrackingUpdateCheckColumns(database).map((column) => `tracking_update_checks.${column}`),
      ...ensureTrackingDownloadJobColumns(database).map((column) => `tracking_download_jobs.${column}`),
    ];
    const backfilledReadingProgressCount = backfillReadingProgressContentRevisions(database);
    const migratedNotificationTypes = migrateNotificationTypes(database);
    const migratedShelfBookTypes = migrateShelfBookTypes(database);

    databaseLogger.info(
      {
        addedColumns,
        backfilledReadingProgressCount,
        databasePath,
        migratedNotificationTypes,
        migratedShelfBookTypes,
      },
      'Database initialized',
    );

    return database;
  } catch (error) {
    databaseLogger.error({databasePath, err: error}, 'Failed to initialize database');
    throw error;
  }
}

function ensureBookFilesTableColumns(database: Database.Database) {
  const existingColumns = new Set(
    (
      database
        .prepare('PRAGMA table_info(book_files)')
        .all() as Array<{name: string}>
    ).map((column) => column.name),
  );

  if (existingColumns.has('page_count')) {
    return [];
  }

  database.exec('ALTER TABLE book_files ADD COLUMN page_count INTEGER NOT NULL DEFAULT 0');
  return ['page_count'];
}

function ensureReadingProgressTableColumns(database: Database.Database) {
  const existingColumns = new Set(
    (
      database
        .prepare('PRAGMA table_info(reading_progress)')
        .all() as Array<{name: string}>
    ).map((column) => column.name),
  );

  const requiredColumns = [
    {name: 'chapter_title', definition: "TEXT NOT NULL DEFAULT ''"},
    {name: 'content_revision', definition: "TEXT NOT NULL DEFAULT ''"},
  ] as const;
  const addedColumns: string[] = [];

  for (const column of requiredColumns) {
    if (existingColumns.has(column.name)) {
      continue;
    }

    database.exec(`ALTER TABLE reading_progress ADD COLUMN ${column.name} ${column.definition}`);
    addedColumns.push(column.name);
  }

  return addedColumns;
}

function ensureTrackingUpdateCheckColumns(database: Database.Database) {
  const existingColumns = new Set(
    (
      database
        .prepare('PRAGMA table_info(tracking_update_checks)')
        .all() as Array<{name: string}>
    ).map((column) => column.name),
  );

  const requiredColumns = [
    {name: 'failure_count', definition: 'INTEGER NOT NULL DEFAULT 0'},
  ] as const;
  const addedColumns: string[] = [];

  for (const column of requiredColumns) {
    if (existingColumns.has(column.name)) {
      continue;
    }

    database.exec(`ALTER TABLE tracking_update_checks ADD COLUMN ${column.name} ${column.definition}`);
    addedColumns.push(column.name);
  }

  return addedColumns;
}

function ensureTrackingDownloadJobColumns(database: Database.Database) {
  const existingColumns = new Set(
    (
      database
        .prepare('PRAGMA table_info(tracking_download_jobs)')
        .all() as Array<{name: string}>
    ).map((column) => column.name),
  );

  const requiredColumns = [
    {name: 'downloaded_episode_count', definition: 'INTEGER NOT NULL DEFAULT 0'},
    {name: 'total_episode_count', definition: 'INTEGER NOT NULL DEFAULT 0'},
  ] as const;
  const addedColumns: string[] = [];

  for (const column of requiredColumns) {
    if (existingColumns.has(column.name)) {
      continue;
    }

    database.exec(`ALTER TABLE tracking_download_jobs ADD COLUMN ${column.name} ${column.definition}`);
    addedColumns.push(column.name);
  }

  return addedColumns;
}

export const database = initializeDatabase();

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

    CREATE INDEX IF NOT EXISTS idx_notifications_created_at
      ON notifications (created_at);

    CREATE INDEX IF NOT EXISTS idx_notifications_read_at
      ON notifications (read_at);

    CREATE INDEX IF NOT EXISTS idx_notifications_expires_at
      ON notifications (expires_at);

    CREATE UNIQUE INDEX IF NOT EXISTS idx_notifications_type_related
      ON notifications (type, related_id)
      WHERE related_id IS NOT NULL;
  `);

  return true;
}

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
    {name: 'serial_url', definition: "TEXT NOT NULL DEFAULT ''"},
    {name: 'serial_started_at', definition: "TEXT NOT NULL DEFAULT ''"},
    {name: 'serial_updated_at', definition: "TEXT NOT NULL DEFAULT ''"},
    {name: 'subjects_json', definition: "TEXT NOT NULL DEFAULT '[]'"},
  ] as const;
  const addedColumns: string[] = [];

  for (const column of requiredColumns) {
    if (existingColumns.has(column.name)) {
      continue;
    }

    database.exec(`ALTER TABLE books ADD COLUMN ${column.name} ${column.definition}`);
    addedColumns.push(column.name);
  }

  return addedColumns;
}

function migrateShelfBookTypes(database: Database.Database) {
  const novelResult = database
    .prepare(`
      UPDATE shelves
      SET book_type = 'NovelPublished'
      WHERE book_type = 'Novel'
    `)
    .run();
  const comicResult = database
    .prepare(`
      UPDATE shelves
      SET book_type = 'Manga'
      WHERE book_type = 'Comic'
    `)
    .run();

  return novelResult.changes + comicResult.changes;
}
