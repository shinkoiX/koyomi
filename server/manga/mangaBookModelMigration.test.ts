import assert from 'node:assert/strict';
import test from 'node:test';

import Database from 'better-sqlite3';

import {createBookContentRevision} from '../books/bookContentRevision.js';
import {runDatabaseMigrations} from '../database/migrations.js';
import {createDatabaseSchema} from '../database/schema.js';

test('splits legacy multi-volume manga into per-volume books and preserves progress, completions, and series', () => {
  const database = new Database(':memory:');

  try {
    database.pragma('foreign_keys = ON');
    createDatabaseSchema(database);

    const now = '2026-01-01T00:00:00.000Z';
    database.prepare(`
      INSERT INTO shelves (id, name, book_type, watched_path, uploads_path, created_at, updated_at)
      VALUES ('manga-shelf', 'Manga', 'Manga', '', './library/manga', ?, ?)
    `).run(now, now);
    database.prepare(`
      INSERT INTO shelves (id, name, book_type, watched_path, uploads_path, created_at, updated_at)
      VALUES ('novel-shelf', 'Novels', 'NovelPublished', '', './library/novels', ?, ?)
    `).run(now, now);

    // Legacy 3-volume manga with progress on Vol 2 and completion on Vol 1.
    database.prepare(`
      INSERT INTO books (
        id, shelf_id, content_fingerprint, title, author, cover, cover_thumbnail,
        description, publisher, language, published_at, isbn,
        serial_url, serial_started_at, serial_updated_at, subjects_json, created_at, updated_at
      ) VALUES (
        'legacy-series', 'manga-shelf', 'folder-hash-series', '[Artist] Star Saga', 'Artist',
        '/api/assets/covers/fp-vol1.jpg', '/api/assets/covers/fp-vol1.thumb.webp',
        '', 'Publisher', 'ja', '', '', '', '', '', '[]', ?, ?
      )
    `).run(now, now);

    const insertFile = database.prepare(`
      INSERT INTO book_files (
        id, book_id, shelf_id, stored_path, source_type, file_name,
        file_size, file_mtime, page_count, content_fingerprint, is_missing,
        last_scanned_at, created_at, updated_at
      ) VALUES (?, ?, ?, ?, 'upload', ?, 100, ?, 180, ?, ?, ?, ?, ?)
    `);

    insertFile.run('file-v1', 'legacy-series', 'manga-shelf', './library/manga/[Artist] Star Saga/[Artist] Star Saga Vol 01.epub', '[Artist] Star Saga Vol 01.epub', 1001, 'fp-vol1', 0, now, now, now);
    insertFile.run('file-v2', 'legacy-series', 'manga-shelf', './library/manga/[Artist] Star Saga/[Artist] Star Saga Vol 02', '[Artist] Star Saga Vol 02', 1002, 'fp-vol2', 0, now, now, now);
    insertFile.run('file-v3', 'legacy-series', 'manga-shelf', './library/manga/[Artist] Star Saga/[Artist] Star Saga Vol 03', '[Artist] Star Saga Vol 03', 1003, 'fp-vol3', 0, now, now, now);
    // Missing legacy folder with a different fingerprint.
    insertFile.run('file-v1-old', 'legacy-series', 'manga-shelf', './library/manga/[Artist] Star Saga/[Artist] Star Saga Vol 01', '[Artist] Star Saga Vol 01', 1000, 'fp-vol1-old', 1, now, now, now);

    database.prepare('INSERT INTO completed_manga_volumes (book_file_id, completed_at) VALUES (?, ?)')
      .run('file-v1', '2026-01-02T00:00:00.000Z');
    database.prepare(`
      INSERT INTO reading_progress (
        book_id, content_revision, chapter_id, chapter_title,
        paragraph_index, paragraph_offset_px, chapter_progress, book_progress, updated_at
      ) VALUES ('legacy-series', 'old-multi-rev', 'file-v2', '[Artist] Star Saga Vol 02', 42, 0, 0.25, 0.42, '2026-01-03T00:00:00.000Z')
    `).run();

    // Renamed folder duplicate fingerprint scenario: missing book shares fingerprints with active book.
    database.prepare(`
      INSERT INTO books (
        id, shelf_id, content_fingerprint, title, author, cover, cover_thumbnail,
        description, publisher, language, published_at, isbn,
        serial_url, serial_started_at, serial_updated_at, subjects_json, created_at, updated_at
      ) VALUES
        ('old-renamed', 'manga-shelf', 'folder-hash-old', 'Quest!?', '', '', '', '', '', '', '', '', '', '', '', '[]', ?, ?),
        ('new-renamed', 'manga-shelf', 'folder-hash-new', 'Quest！？', '', '', '', '', '', '', '', '', '', '', '', '[]', ?, ?)
    `).run(now, now, now, now);
    insertFile.run('file-q-miss', 'old-renamed', 'manga-shelf', './library/manga/Quest!?/Quest!? Vol 01', 'Quest!? Vol 01', 2001, 'fp-q1', 1, now, now, now);
    insertFile.run('file-q-act', 'new-renamed', 'manga-shelf', './library/manga/Quest！？/Quest！？ Vol 01', 'Quest！？ Vol 01', 2001, 'fp-q1', 0, now, now, now);

    // Novel series without book_companions yet should also get inferred series backfilled.
    database.prepare(`
      INSERT INTO books (
        id, shelf_id, content_fingerprint, title, author, cover, cover_thumbnail,
        description, publisher, language, published_at, isbn,
        serial_url, serial_started_at, serial_updated_at, subjects_json, created_at, updated_at
      ) VALUES
        ('novel-1', 'novel-shelf', 'fp-n1', 'Moonlight', 'Writer', '', '', '', '', '', '', '', '', '', '', '[]', ?, ?),
        ('novel-2', 'novel-shelf', 'fp-n2', 'Moonlight 2', 'Writer', '', '', '', '', '', '', '', '', '', '', '[]', ?, ?)
    `).run(now, now, now, now);
    insertFile.run('file-n1', 'novel-1', 'novel-shelf', './library/novels/Moonlight/Moonlight.epub', 'Moonlight.epub', 3001, 'fp-n1', 0, now, now, now);
    insertFile.run('file-n2', 'novel-2', 'novel-shelf', './library/novels/Moonlight/Moonlight 2.epub', 'Moonlight 2.epub', 3002, 'fp-n2', 0, now, now, now);

    const report = runDatabaseMigrations(database);
    assert.equal(report.migratedMangaBooks, 3);
    assert.equal(report.splitMangaVolumes, 5);
    assert.equal(report.backfilledSeriesCompanions, 5); // 3 active manga volumes + 2 novels

    // Active volume 2 reused 'legacy-series' book_id so progress stays attached cleanly.
    const vol2File = database.prepare('SELECT book_id FROM book_files WHERE id = ?').get('file-v2') as {book_id: string};
    assert.equal(vol2File.book_id, 'legacy-series');

    const progress = database.prepare('SELECT * FROM reading_progress WHERE book_id = ?').get('legacy-series') as {
      chapter_id: string;
      paragraph_index: number;
      book_progress: number;
      content_revision: string;
    };
    assert.equal(progress.chapter_id, 'file-v2');
    assert.equal(progress.paragraph_index, 42);
    assert.equal(progress.book_progress, 0.25);
    assert.equal(
      progress.content_revision,
      createBookContentRevision([{id: 'file-v2', contentFingerprint: 'fp-vol2', fileMtime: 1002}]),
    );

    // Completed volume 1 migrated to completed_books, while Vol 2 & Vol 3 remain uncompleted.
    const vol1File = database.prepare('SELECT book_id FROM book_files WHERE id = ?').get('file-v1') as {book_id: string};
    const vol3File = database.prepare('SELECT book_id FROM book_files WHERE id = ?').get('file-v3') as {book_id: string};
    const completedIds = (database.prepare('SELECT book_id FROM completed_books').all() as Array<{book_id: string}>)
      .map((row) => row.book_id);
    assert.deepEqual(completedIds, [vol1File.book_id]);

    // All 3 Star Saga volumes inherited author/publisher, have volume titles, and share one series_key with positions 1..3.
    const sagaBooks = database.prepare(`
      SELECT b.id, b.title, b.author, b.publisher, c.series_key, c.series_name, c.series_position
      FROM books b
      JOIN book_companions c ON c.book_id = b.id
      WHERE b.id IN (?, ?, ?)
      ORDER BY c.series_position ASC
    `).all(vol1File.book_id, vol2File.book_id, vol3File.book_id) as Array<{
      id: string;
      title: string;
      author: string;
      publisher: string;
      series_key: string;
      series_name: string;
      series_position: number;
    }>;
    assert.deepEqual(sagaBooks.map((book) => book.series_position), [1, 2, 3]);
    assert.equal(new Set(sagaBooks.map((book) => book.series_key)).size, 1);
    assert.equal(sagaBooks[0].series_name, 'Star Saga');
    assert.equal(sagaBooks[0].title, '[Artist] Star Saga Vol 01');
    assert.equal(sagaBooks[2].author, 'Artist');
    assert.equal(sagaBooks[2].publisher, 'Publisher');

    // Coalesced renamed folder files share one book and the orphaned empty book was deleted.
    const coalesced = database.prepare('SELECT book_id FROM book_files WHERE id IN (?, ?)').all('file-q-miss', 'file-q-act') as Array<{book_id: string}>;
    assert.equal(coalesced[0].book_id, coalesced[1].book_id);
    assert.equal(database.prepare('SELECT id FROM books WHERE id = ?').get('old-renamed'), undefined);

    // Novel series backfilled into book_companions.
    const novelCompanions = database.prepare(`
      SELECT book_id, series_key, series_position FROM book_companions WHERE book_id IN ('novel-1', 'novel-2') ORDER BY series_position
    `).all() as Array<{book_id: string; series_key: string; series_position: number}>;
    assert.deepEqual(novelCompanions.map((row) => row.series_position), [1, 2]);
    assert.equal(novelCompanions[0].series_key, novelCompanions[1].series_key);

    // Re-running migrations is a clean no-op.
    const secondReport = runDatabaseMigrations(database);
    assert.equal(secondReport.migratedMangaBooks, 0);
    assert.equal(secondReport.splitMangaVolumes, 0);
    assert.equal(secondReport.backfilledSeriesCompanions, 0);
  } finally {
    database.close();
  }
});
