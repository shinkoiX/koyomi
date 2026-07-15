import assert from 'node:assert/strict';
import test from 'node:test';

import Database from 'better-sqlite3';

import {createBookContentRevision} from '../books/bookContentRevision.js';
import {backfillReadingProgressContentRevisions} from './readingProgressMigration.js';

test('backfills legacy reading progress with the current content revision', () => {
  const database = new Database(':memory:');

  try {
    database.exec(`
      CREATE TABLE reading_progress (
        book_id TEXT PRIMARY KEY,
        content_revision TEXT NOT NULL DEFAULT ''
      );
      CREATE TABLE book_files (
        id TEXT PRIMARY KEY,
        book_id TEXT NOT NULL,
        content_fingerprint TEXT NOT NULL,
        file_mtime INTEGER NOT NULL,
        is_missing INTEGER NOT NULL
      );
    `);
    database.prepare('INSERT INTO reading_progress (book_id) VALUES (?)').run('book-id');
    database.prepare(`
      INSERT INTO book_files (id, book_id, content_fingerprint, file_mtime, is_missing)
      VALUES (?, ?, ?, ?, ?)
    `).run('volume-2', 'book-id', 'second-fingerprint', 2, 0);
    database.prepare(`
      INSERT INTO book_files (id, book_id, content_fingerprint, file_mtime, is_missing)
      VALUES (?, ?, ?, ?, ?)
    `).run('volume-1', 'book-id', 'first-fingerprint', 1, 0);

    assert.equal(backfillReadingProgressContentRevisions(database), 1);
    assert.equal(
      (database.prepare('SELECT content_revision FROM reading_progress WHERE book_id = ?').get('book-id') as {
        content_revision: string;
      }).content_revision,
      createBookContentRevision([
        {contentFingerprint: 'first-fingerprint', fileMtime: 1, id: 'volume-1'},
        {contentFingerprint: 'second-fingerprint', fileMtime: 2, id: 'volume-2'},
      ]),
    );
    assert.equal(backfillReadingProgressContentRevisions(database), 0);
  } finally {
    database.close();
  }
});
