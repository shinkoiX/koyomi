import assert from 'node:assert/strict';
import test from 'node:test';

import Database from 'better-sqlite3';

import {runDatabaseMigrations} from './migrations.js';
import {createDatabaseSchema} from './schema.js';
import {runInDatabaseTransaction} from './transaction.js';

test('upgrades legacy schema and preserves migrated records', () => {
  const database = new Database(':memory:');

  try {
    database.pragma('foreign_keys = ON');
    createLegacySchema(database);
    createDatabaseSchema(database);
    seedLegacyRecords(database);

    const report = runDatabaseMigrations(database);

    assert.ok(report.addedColumns.includes('books.cover_thumbnail'));
    assert.ok(report.addedColumns.includes('reading_progress.chapter_title'));
    assert.ok(report.addedColumns.includes('tracking_update_checks.failure_count'));
    assert.ok(report.addedColumns.includes('tracking_download_jobs.downloaded_episode_count'));
    assert.equal(report.migratedNotificationTypes, true);
    assert.equal(report.migratedShelfBookTypes, 2);
    assert.equal(report.migratedCompletedMangaVolumes, 1);

    assert.deepEqual(
      database.prepare('SELECT id, book_type FROM shelves ORDER BY id').all(),
      [
        {id: 'comic-shelf', book_type: 'Manga'},
        {id: 'novel-shelf', book_type: 'NovelPublished'},
      ],
    );
    assert.deepEqual(
      database.prepare('SELECT id, type, title FROM notifications').get(),
      {id: 'notification-1', title: 'Legacy notification', type: 'shelf-scan'},
    );
    assert.deepEqual(
      database.prepare('SELECT book_file_id, completed_at FROM completed_manga_volumes').get(),
      {book_file_id: 'manga-file', completed_at: '2026-01-02T00:00:00.000Z'},
    );

    database.prepare(`
      INSERT INTO notifications (
        id, type, severity, title, message, data_json, related_id, read_at, created_at, expires_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      'notification-2',
      'tracking-update',
      'info',
      'Tracking update',
      'An update is available.',
      '{}',
      null,
      '',
      '2026-01-03T00:00:00.000Z',
      '2026-02-03T00:00:00.000Z',
    );

    const secondReport = runDatabaseMigrations(database);

    assert.deepEqual(secondReport.addedColumns, []);
    assert.equal(secondReport.migratedCompletedMangaVolumes, 0);
    assert.equal(secondReport.migratedNotificationTypes, false);
    assert.equal(secondReport.migratedShelfBookTypes, 0);
  } finally {
    database.close();
  }
});

test('rolls back every write when a database transaction fails', () => {
  const database = new Database(':memory:');

  try {
    database.exec('CREATE TABLE transaction_records (id TEXT PRIMARY KEY)');

    assert.throws(() => runInDatabaseTransaction(database, () => {
      database.prepare('INSERT INTO transaction_records (id) VALUES (?)').run('first');
      database.prepare('INSERT INTO transaction_records (id) VALUES (?)').run('second');
      throw new Error('stop transaction');
    }), /stop transaction/);

    assert.equal(
      (database.prepare('SELECT COUNT(*) AS count FROM transaction_records').get() as {count: number}).count,
      0,
    );
  } finally {
    database.close();
  }
});

function createLegacySchema(database: Database.Database) {
  database.exec(`
    CREATE TABLE shelves (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL UNIQUE COLLATE NOCASE,
      book_type TEXT NOT NULL,
      watched_path TEXT NOT NULL,
      uploads_path TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE books (
      id TEXT PRIMARY KEY,
      shelf_id TEXT NOT NULL,
      content_fingerprint TEXT NOT NULL,
      title TEXT NOT NULL,
      author TEXT NOT NULL,
      cover TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE (shelf_id, content_fingerprint),
      FOREIGN KEY (shelf_id) REFERENCES shelves(id) ON DELETE CASCADE
    );

    CREATE TABLE reading_progress (
      book_id TEXT PRIMARY KEY,
      chapter_id TEXT NOT NULL,
      paragraph_index INTEGER NOT NULL,
      paragraph_offset_px REAL NOT NULL,
      chapter_progress REAL NOT NULL,
      book_progress REAL NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE CASCADE
    );

    CREATE TABLE tracking_subscriptions (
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

    CREATE TABLE tracking_update_checks (
      subscription_id TEXT PRIMARY KEY,
      last_checked_at TEXT NOT NULL DEFAULT '',
      remote_updated_at TEXT NOT NULL DEFAULT '',
      local_updated_at TEXT NOT NULL DEFAULT '',
      pending_episode_count INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL,
      error TEXT NOT NULL DEFAULT '',
      last_download_job_id TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL,
      FOREIGN KEY (subscription_id) REFERENCES tracking_subscriptions(id) ON DELETE CASCADE
    );

    CREATE TABLE tracking_download_jobs (
      id TEXT PRIMARY KEY,
      plugin_id TEXT NOT NULL,
      subscription_id TEXT NOT NULL,
      status TEXT NOT NULL,
      error TEXT NOT NULL DEFAULT '',
      output_path TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      completed_at TEXT NOT NULL DEFAULT '',
      FOREIGN KEY (subscription_id) REFERENCES tracking_subscriptions(id) ON DELETE CASCADE
    );

    CREATE TABLE notifications (
      id TEXT PRIMARY KEY,
      type TEXT NOT NULL CHECK (type IN ('shelf-scan', 'metadata-scrape', 'shelf-upload')),
      severity TEXT NOT NULL CHECK (severity IN ('success', 'warning', 'error', 'info')),
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      data_json TEXT NOT NULL DEFAULT '{}',
      related_id TEXT,
      read_at TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      expires_at TEXT NOT NULL
    );
  `);
}

function seedLegacyRecords(database: Database.Database) {
  const insertShelf = database.prepare(`
    INSERT INTO shelves (id, name, book_type, watched_path, uploads_path, created_at, updated_at)
    VALUES (?, ?, ?, '', ?, ?, ?)
  `);
  const createdAt = '2026-01-01T00:00:00.000Z';

  insertShelf.run('comic-shelf', 'Legacy Comic', 'Comic', './comic', createdAt, createdAt);
  insertShelf.run('novel-shelf', 'Legacy Novel', 'Novel', './novel', createdAt, createdAt);
  database.prepare(`
    INSERT INTO books (
      id, shelf_id, content_fingerprint, title, author, cover, description, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, '', '', ?, ?)
  `).run('manga-book', 'comic-shelf', 'fingerprint', 'Manga', 'Author', createdAt, createdAt);
  database.prepare(`
    INSERT INTO book_files (
      id, book_id, shelf_id, stored_path, source_type, file_name, file_size, file_mtime,
      content_fingerprint, is_missing, last_scanned_at, created_at, updated_at
    ) VALUES (?, ?, ?, ?, 'upload', ?, 1, 1, ?, 0, ?, ?, ?)
  `).run(
    'manga-file',
    'manga-book',
    'comic-shelf',
    './comic/manga.cbz',
    'manga.cbz',
    'fingerprint',
    createdAt,
    createdAt,
    createdAt,
  );
  database.prepare('INSERT INTO completed_books (book_id, completed_at) VALUES (?, ?)')
    .run('manga-book', '2026-01-02T00:00:00.000Z');
  database.prepare(`
    INSERT INTO notifications (
      id, type, severity, title, message, data_json, related_id, read_at, created_at, expires_at
    ) VALUES (?, 'shelf-scan', 'success', ?, '', '{}', NULL, '', ?, ?)
  `).run(
    'notification-1',
    'Legacy notification',
    createdAt,
    '2026-02-01T00:00:00.000Z',
  );
}
