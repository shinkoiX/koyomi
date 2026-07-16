import type Database from 'better-sqlite3';

import {createBookContentRevision} from '../books/bookContentRevision.js';

interface BookFileRevisionRow {
  content_fingerprint: string;
  file_mtime: number;
  id: string;
}

export function backfillReadingProgressContentRevisions(database: Database.Database) {
  const progressRows = database
    .prepare(`
      SELECT book_id
      FROM reading_progress
      WHERE content_revision = ''
    `)
    .all() as Array<{book_id: string}>;
  const selectBookFiles = database.prepare(`
    SELECT id, content_fingerprint, file_mtime
    FROM book_files
    WHERE book_id = ?
      AND is_missing = 0
    ORDER BY id ASC
  `);
  const updateProgress = database.prepare(`
    UPDATE reading_progress
    SET content_revision = ?
    WHERE book_id = ?
      AND content_revision = ''
  `);

  return database.transaction(() => {
    let backfilledCount = 0;

    for (const progressRow of progressRows) {
      const bookFiles = selectBookFiles.all(progressRow.book_id) as BookFileRevisionRow[];
      const contentRevision = createBookContentRevision(bookFiles.map((bookFile) => ({
        contentFingerprint: bookFile.content_fingerprint,
        fileMtime: bookFile.file_mtime,
        id: bookFile.id,
      })));
      const result = updateProgress.run(contentRevision, progressRow.book_id);

      backfilledCount += result.changes;
    }

    return backfilledCount;
  })();
}
