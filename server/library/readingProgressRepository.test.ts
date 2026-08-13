import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

test('persists and lists reading progress for active books', async () => {
  await withTempDirectory(async (tempDirectoryPath) => {
    const originalCwd = process.cwd();

    try {
      process.chdir(tempDirectoryPath);

      const {createBook} = await import('../books/bookRepository.js');
      const {createBookFile, markBookFileMissing} = await import('../books/bookFileRepository.js');
      const {
        getReadingProgress,
        listRecentReadingProgress,
        updateReadingProgressContentRevision,
        upsertReadingProgress,
      } = await import('./readingProgressRepository.js');
      const {createShelf} = await import('./shelfRepository.js');
      const shelf = createShelf({
        bookType: 'NovelPublished',
        name: 'Progress Shelf',
        uploadsPath: './library/uploads',
        watchedPath: './library/watched',
      });
      const activeBook = createBook({
        author: 'Reader',
        contentFingerprint: 'active-fingerprint',
        cover: '',
        coverThumbnail: '',
        description: '',
        isbn: '',
        language: 'en',
        publishedAt: '',
        publisher: '',
        serialStartedAt: '',
        serialUpdatedAt: '',
        serialUrl: '',
        shelfId: shelf.id,
        subjects: [],
        title: 'Active Book',
      });
      const activeFile = createBookFile({
        bookId: activeBook.id,
        contentFingerprint: 'active-fingerprint',
        fileMtime: Date.now(),
        fileName: 'active.epub',
        fileSize: 1024,
        lastScannedAt: new Date().toISOString(),
        shelfId: shelf.id,
        sourceType: 'upload',
        storedPath: './library/uploads/active.epub',
      });
      const missingBook = createBook({
        author: 'Reader',
        contentFingerprint: 'missing-fingerprint',
        cover: '',
        coverThumbnail: '',
        description: '',
        isbn: '',
        language: 'en',
        publishedAt: '',
        publisher: '',
        serialStartedAt: '',
        serialUpdatedAt: '',
        serialUrl: '',
        shelfId: shelf.id,
        subjects: [],
        title: 'Missing Book',
      });
      const missingFile = createBookFile({
        bookId: missingBook.id,
        contentFingerprint: 'missing-fingerprint',
        fileMtime: Date.now(),
        fileName: 'missing.epub',
        fileSize: 1024,
        lastScannedAt: new Date().toISOString(),
        shelfId: shelf.id,
        sourceType: 'upload',
        storedPath: './library/uploads/missing.epub',
      });

      assert.equal(getReadingProgress(activeBook.id), null);

      const firstProgress = upsertReadingProgress({
        bookId: activeBook.id,
        bookProgress: 0.25,
        chapterId: 'chapter-1',
        chapterTitle: 'Chapter One',
        chapterProgress: 0.5,
        contentRevision: 'active-revision',
        paragraphIndex: 3,
        paragraphOffsetPx: -12,
      });

      assert.equal(firstProgress.bookId, activeBook.id);
      assert.equal(firstProgress.chapterId, 'chapter-1');
      assert.equal(firstProgress.chapterTitle, 'Chapter One');
      assert.equal(firstProgress.contentRevision, 'active-revision');
      assert.equal(firstProgress.paragraphIndex, 3);
      assert.equal(getReadingProgress(activeBook.id)?.bookProgress, 0.25);

      upsertReadingProgress({
        bookId: activeBook.id,
        bookProgress: 0.75,
        chapterId: 'chapter-2',
        chapterTitle: 'Chapter Two',
        chapterProgress: 0.25,
        contentRevision: 'active-revision',
        paragraphIndex: 9,
        paragraphOffsetPx: 4,
      });
      upsertReadingProgress({
        bookId: missingBook.id,
        bookProgress: 0.5,
        chapterId: 'chapter-hidden',
        chapterTitle: 'Hidden Chapter',
        chapterProgress: 0.5,
        contentRevision: 'missing-revision',
        paragraphIndex: 1,
        paragraphOffsetPx: 0,
      });
      markBookFileMissing(missingFile.id, new Date().toISOString());

      const savedProgress = getReadingProgress(activeBook.id);
      assert.equal(savedProgress?.chapterId, 'chapter-2');
      assert.equal(savedProgress?.bookProgress, 0.75);
      assert.equal(
        updateReadingProgressContentRevision(activeBook.id, 'updated-revision'),
        true,
      );
      assert.deepEqual(
        getReadingProgress(activeBook.id),
        {
          ...savedProgress,
          contentRevision: 'updated-revision',
        },
      );
      assert.equal(
        updateReadingProgressContentRevision(activeBook.id, 'updated-revision'),
        false,
      );
      assert.deepEqual(listRecentReadingProgress(10).map((progress) => progress.bookId), [activeBook.id]);

      markBookFileMissing(activeFile.id, new Date().toISOString());
      assert.deepEqual(listRecentReadingProgress(10), []);
    } finally {
      process.chdir(originalCwd);
    }
  });
});

async function withTempDirectory(callback: (tempDirectoryPath: string) => Promise<void>) {
  const tempDirectoryPath = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'koyomi-reading-progress-test-'));

  try {
    await callback(tempDirectoryPath);
  } finally {
    await fs.promises.rm(tempDirectoryPath, {force: true, recursive: true});
  }
}
