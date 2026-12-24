import type Database from 'better-sqlite3';

export function createDatabaseSchema(database: Database.Database) {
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

    CREATE INDEX IF NOT EXISTS idx_books_shelf_id ON books (shelf_id);
    CREATE INDEX IF NOT EXISTS idx_book_files_book_id ON book_files (book_id);
    CREATE INDEX IF NOT EXISTS idx_book_files_shelf_missing ON book_files (shelf_id, is_missing);

    CREATE TABLE IF NOT EXISTS file_navigation (
      file_id TEXT PRIMARY KEY REFERENCES book_files(id) ON DELETE CASCADE,
      fingerprint TEXT NOT NULL,
      data TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS novel_chapter_indexes (
      file_id TEXT PRIMARY KEY REFERENCES book_files(id) ON DELETE CASCADE,
      fingerprint TEXT NOT NULL,
      data TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS book_companions (
      book_id TEXT PRIMARY KEY REFERENCES books(id) ON DELETE CASCADE,
      metadata TEXT NOT NULL,
      series_key TEXT,
      series_position REAL,
      series_name TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_companions_series ON book_companions(series_key);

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

    CREATE INDEX IF NOT EXISTS idx_auth_sessions_expires_at ON auth_sessions (expires_at);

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

    CREATE INDEX IF NOT EXISTS idx_reading_progress_updated_at ON reading_progress (updated_at);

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

    CREATE TABLE IF NOT EXISTS favorite_books (
      book_id TEXT PRIMARY KEY,
      created_at TEXT NOT NULL,
      FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_favorite_books_created_at ON favorite_books (created_at);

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

    CREATE INDEX IF NOT EXISTS idx_notifications_created_at ON notifications (created_at);
    CREATE INDEX IF NOT EXISTS idx_notifications_read_at ON notifications (read_at);
    CREATE INDEX IF NOT EXISTS idx_notifications_expires_at ON notifications (expires_at);
    CREATE UNIQUE INDEX IF NOT EXISTS idx_notifications_type_related
      ON notifications (type, related_id)
      WHERE related_id IS NOT NULL;
  `);
}
