import assert from 'node:assert/strict';
import fs from 'node:fs';
import http, {type RequestListener} from 'node:http';
import type {AddressInfo} from 'node:net';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

test('rejects stale progress before it overwrites the current reading position', async () => {
  await withTempDirectory(async (tempDirectoryPath) => {
    const originalCwd = process.cwd();

    try {
      process.chdir(tempDirectoryPath);

      const {createBook} = await import('../books/bookRepository.js');
      const {
        createBookFile,
        getBookContentRevision,
        updateBookFileFromScan,
      } = await import('../books/bookFileRepository.js');
      const {getCurrentReadingProgress} = await import('./readingProgressQueryService.js');
      const {getReadingProgress} = await import('./readingProgressRepository.js');
      const {
        ReadingProgressRevisionConflictError,
        ReadingProgressWriteConflictError,
        saveReadingProgress,
      } = await import('./readingProgressService.js');
      const {createShelf} = await import('./shelfRepository.js');
      const shelf = createShelf({
        bookType: 'NovelPublished',
        name: 'Progress Revision Shelf',
        uploadsPath: './library/uploads',
        watchedPath: '',
      });
      const book = createBook({
        author: 'Reader',
        contentFingerprint: 'initial-fingerprint',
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
        title: 'Revision Book',
      });
      const bookFile = createBookFile({
        bookId: book.id,
        contentFingerprint: 'initial-fingerprint',
        fileMtime: 1,
        fileName: 'revision.epub',
        fileSize: 1024,
        lastScannedAt: new Date().toISOString(),
        shelfId: shelf.id,
        sourceType: 'upload',
        storedPath: './library/uploads/revision.epub',
      });
      const initialRevision = getBookContentRevision(book.id);
      const progressInput = {
        bookId: book.id,
        bookProgress: 0.25,
        chapterId: 'chapter-1',
        chapterProgress: 0.5,
        chapterTitle: 'Chapter One',
        paragraphIndex: 4,
        paragraphOffsetPx: 12,
      };

      const initialProgress = saveReadingProgress({
        ...progressInput,
        contentRevision: initialRevision,
      }).progress;
      assert.throws(
        () => saveReadingProgress({
          ...progressInput,
          bookProgress: 0.9,
          contentRevision: initialRevision,
          expectedUpdatedAt: '2020-01-01T00:00:00.000Z',
        }),
        ReadingProgressWriteConflictError,
      );
      assert.equal(getReadingProgress(book.id)?.updatedAt, initialProgress.updatedAt);
      assert.equal(getReadingProgress(book.id)?.bookProgress, 0.25);
      updateBookFileFromScan(bookFile.id, {
        bookId: book.id,
        contentFingerprint: 'updated-fingerprint',
        fileMtime: 2,
        fileName: bookFile.fileName,
        fileSize: 2048,
        lastScannedAt: new Date().toISOString(),
        sourceType: bookFile.sourceType,
      });

      const currentRevision = getBookContentRevision(book.id);

      assert.notEqual(currentRevision, initialRevision);
      assert.equal(getCurrentReadingProgress(book.id), null);
      assert.throws(
        () => saveReadingProgress({
          ...progressInput,
          bookProgress: 0.9,
          contentRevision: initialRevision,
        }),
        ReadingProgressRevisionConflictError,
      );
      assert.equal(getReadingProgress(book.id)?.bookProgress, 0.25);
      assert.equal(getReadingProgress(book.id)?.contentRevision, initialRevision);

      const express = (await import('express')).default;
      const {registerBookRoutes} = await import('../http/routes/bookRoutes.js');
      const app = express();

      app.use(express.json());
      registerBookRoutes(app);

      await withHttpServer(app, async (baseUrl) => {
        const response = await fetch(`${baseUrl}/api/books/${book.id}/progress`, {
          body: JSON.stringify({
            ...progressInput,
            bookProgress: 0.9,
            contentRevision: initialRevision,
          }),
          headers: {'content-type': 'application/json'},
          method: 'PUT',
        });

        assert.equal(response.status, 409);
        assert.deepEqual(await response.json(), {
          error: 'The book content changed before this reading position was saved.',
        });
      });
      assert.equal(getReadingProgress(book.id)?.bookProgress, 0.25);

      const currentProgress = saveReadingProgress({
        ...progressInput,
        bookProgress: 0.1,
        contentRevision: currentRevision,
        expectedUpdatedAt: null,
      }).progress;

      assert.equal(currentProgress.bookProgress, 0.1);
      assert.equal(getCurrentReadingProgress(book.id)?.contentRevision, currentRevision);
    } finally {
      process.chdir(originalCwd);
    }
  });
});

async function withHttpServer(app: RequestListener, run: (baseUrl: string) => Promise<void>) {
  const server = http.createServer(app);

  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', resolve);
  });

  try {
    const address = server.address() as AddressInfo;

    await run(`http://127.0.0.1:${address.port}`);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => {
        if (error) {
          reject(error);
          return;
        }

        resolve();
      });
    });
  }
}

async function withTempDirectory(callback: (tempDirectoryPath: string) => Promise<void>) {
  const tempDirectoryPath = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'koyomi-progress-revision-test-'));

  try {
    await callback(tempDirectoryPath);
  } finally {
    await fs.promises.rm(tempDirectoryPath, {force: true, recursive: true});
  }
}
