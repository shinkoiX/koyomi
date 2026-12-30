import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import {database} from '../database.js';
import {createBook} from '../books/bookRepository.js';
import {createBookFile, getBookContentRevision} from '../books/bookFileRepository.js';
import {resolveSeriesResumeTarget} from './seriesResumeService.js';
import {upsertReadingProgress} from '../library/readingProgressRepository.js';
import {createShelf, deleteShelf} from '../library/shelfRepository.js';
import {saveCompanion} from '../metadata/navigationRepository.js';

function createTestBook(input: {
  filePath: string;
  fingerprint: string;
  position?: number;
  seriesKey?: string;
  seriesName?: string;
  shelfId: string;
  title: string;
}) {
  fs.writeFileSync(input.filePath, input.fingerprint);
  const stat = fs.statSync(input.filePath);
  const book = createBook({
    author: 'Tester',
    contentFingerprint: input.fingerprint,
    cover: '',
    coverThumbnail: '',
    description: '',
    isbn: '',
    language: 'ja',
    publishedAt: '',
    publisher: '',
    serialStartedAt: '',
    serialUpdatedAt: '',
    serialUrl: '',
    shelfId: input.shelfId,
    subjects: [],
    title: input.title,
  });
  createBookFile({
    bookId: book.id,
    contentFingerprint: input.fingerprint,
    fileMtime: stat.mtimeMs,
    fileName: path.basename(input.filePath),
    fileSize: stat.size,
    lastScannedAt: new Date().toISOString(),
    pageCount: 20,
    shelfId: input.shelfId,
    sourceType: 'watch',
    storedPath: input.filePath,
  });

  if (input.seriesKey && input.seriesName) {
    saveCompanion(book.id, undefined, {
      key: input.seriesKey,
      name: input.seriesName,
      ...(input.position !== undefined ? {position: input.position} : {}),
    });
  }

  return book;
}

test('resolveSeriesResumeTarget resolves to the newest read volume in the same series and stays on completed end', (t) => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'koyomi-series-resume-'));
  const shelf = createShelf({
    bookType: 'Manga',
    name: `Series Resume Test ${Date.now()}`,
    uploadsPath: path.join(tempDir, 'uploads'),
    watchedPath: path.join(tempDir, 'watched'),
  });
  fs.mkdirSync(shelf.watchedPath, {recursive: true});

  t.after(() => {
    deleteShelf(shelf.id);
    fs.rmSync(tempDir, {force: true, recursive: true});
  });

  const vol1 = createTestBook({
    filePath: path.join(shelf.watchedPath, 'vol1.cbz'),
    fingerprint: `resume-v1-${Date.now()}`,
    position: 1,
    seriesKey: 'series-witch-resume',
    seriesName: 'Test Witch',
    shelfId: shelf.id,
    title: 'Test Witch 1',
  });
  const vol2 = createTestBook({
    filePath: path.join(shelf.watchedPath, 'vol2.cbz'),
    fingerprint: `resume-v2-${Date.now()}`,
    position: 2,
    seriesKey: 'series-witch-resume',
    seriesName: 'Test Witch',
    shelfId: shelf.id,
    title: 'Test Witch 2',
  });
  const otherSeries = createTestBook({
    filePath: path.join(shelf.watchedPath, 'other.cbz'),
    fingerprint: `resume-other-${Date.now()}`,
    position: 1,
    seriesKey: 'series-unrelated',
    seriesName: 'Other Series',
    shelfId: shelf.id,
    title: 'Other Series 1',
  });

  const rev1 = getBookContentRevision(vol1.id);
  const rev2 = getBookContentRevision(vol2.id);
  const revOther = getBookContentRevision(otherSeries.id);

  upsertReadingProgress({
    bookId: vol1.id,
    bookProgress: 1,
    chapterId: 'v1',
    chapterProgress: 1,
    chapterTitle: 'Vol 1',
    contentRevision: rev1,
    paragraphIndex: 19,
    paragraphOffsetPx: 0,
  });
  database.prepare('UPDATE reading_progress SET updated_at = ? WHERE book_id = ?')
    .run('2026-12-30T10:00:00.000Z', vol1.id);

  // Even if vol1 is completed and vol2 has no progress yet, stay on vol1 end (user preference).
  const completedEnd = resolveSeriesResumeTarget(vol1.id);
  assert.equal(completedEnd?.targetBookId, vol1.id);
  assert.equal(completedEnd?.changed, false);
  assert.equal(completedEnd?.progress?.paragraphIndex, 19);

  // Reading vol2 later advances the series resume target to vol2, ignoring newer unrelated series.
  upsertReadingProgress({
    bookId: vol2.id,
    bookProgress: 0.4,
    chapterId: 'v2',
    chapterProgress: 0.4,
    chapterTitle: 'Vol 2',
    contentRevision: rev2,
    paragraphIndex: 7,
    paragraphOffsetPx: 0,
  });
  database.prepare('UPDATE reading_progress SET updated_at = ? WHERE book_id = ?')
    .run('2026-12-30T11:00:00.000Z', vol2.id);

  upsertReadingProgress({
    bookId: otherSeries.id,
    bookProgress: 0.2,
    chapterId: 'o1',
    chapterProgress: 0.2,
    chapterTitle: 'Other 1',
    contentRevision: revOther,
    paragraphIndex: 3,
    paragraphOffsetPx: 0,
  });
  database.prepare('UPDATE reading_progress SET updated_at = ? WHERE book_id = ?')
    .run('2026-12-30T12:00:00.000Z', otherSeries.id);

  const resumedFromVol1 = resolveSeriesResumeTarget(vol1.id);
  assert.equal(resumedFromVol1?.requestedBookId, vol1.id);
  assert.equal(resumedFromVol1?.targetBookId, vol2.id);
  assert.equal(resumedFromVol1?.changed, true);
  assert.equal(resumedFromVol1?.progress?.paragraphIndex, 7);

  // Unrelated series remains isolated.
  const resumedOther = resolveSeriesResumeTarget(otherSeries.id);
  assert.equal(resumedOther?.targetBookId, otherSeries.id);
  assert.equal(resumedOther?.changed, false);
});
