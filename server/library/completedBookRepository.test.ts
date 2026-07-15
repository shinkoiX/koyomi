import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

test('persists manual and revision-aware automatic reading completion', async () => {
  await withTempDirectory(async (tempDirectoryPath) => {
    const originalCwd = process.cwd();

    try {
      process.chdir(tempDirectoryPath);

      const {createBook} = await import('../books/bookRepository.js');
      const {createBookFile, getBookContentRevision} = await import('../books/bookFileRepository.js');
      const {
        getBookDetail,
        getFavoriteCatalogPage,
        getHomeCatalog,
        getLibraryCatalogPage,
        getShelfCatalogPage,
      } = await import('../catalogService.js');
      const {addFavoriteBook} = await import('./favoriteBookRepository.js');
      const {clearBookCompleted, isBookCompleted, markBookCompleted} = await import('./completedBookRepository.js');
      const {
        ReadingProgressRevisionConflictError,
        saveReadingProgress,
      } = await import('./readingProgressService.js');
      const {createShelf} = await import('./shelfRepository.js');
      const shelf = createShelf({
        bookType: 'NovelPublished',
        name: 'Completed Shelf',
        uploadsPath: './library/uploads',
        watchedPath: './library/watched',
      });
      const book = createBook({
        author: 'Completion Author',
        contentFingerprint: 'completed-fingerprint',
        cover: '',
        coverThumbnail: '',
        description: '',
        isbn: '',
        language: '',
        publishedAt: '',
        publisher: '',
        serialStartedAt: '',
        serialUpdatedAt: '',
        serialUrl: '',
        shelfId: shelf.id,
        subjects: [],
        title: 'Completion Book',
      });

      createBookFile({
        bookId: book.id,
        contentFingerprint: book.contentFingerprint,
        fileMtime: Date.now(),
        fileName: 'completed.epub',
        fileSize: 1024,
        lastScannedAt: new Date().toISOString(),
        shelfId: shelf.id,
        sourceType: 'upload',
        storedPath: './library/uploads/completed.epub',
      });

      assert.equal(isBookCompleted(book.id), false);
      assert.equal(markBookCompleted(book.id), true);
      assert.equal(markBookCompleted(book.id), false);
      assert.equal(getBookDetail(book.id)?.book.isCompleted, true);
      assert.equal(clearBookCompleted(book.id), true);
      assert.equal(clearBookCompleted(book.id), false);

      const contentRevision = getBookContentRevision(book.id);
      const progressInput = {
        bookId: book.id,
        chapterId: 'chapter-1',
        chapterProgress: 1,
        chapterTitle: 'Chapter One',
        paragraphIndex: 4,
        paragraphOffsetPx: 0,
      };
      assert.throws(
        () => saveReadingProgress({
          ...progressInput,
          bookProgress: 1,
          contentRevision: 'stale-revision',
        }),
        ReadingProgressRevisionConflictError,
      );
      assert.equal(isBookCompleted(book.id), false);

      const completedSave = saveReadingProgress({
        ...progressInput,
        bookProgress: 1,
        contentRevision,
      });

      assert.equal(completedSave.completionChanged, true);
      assert.equal(isBookCompleted(book.id), true);

      const lowerProgressSave = saveReadingProgress({
        ...progressInput,
        bookProgress: 0.35,
        chapterProgress: 0.35,
        contentRevision,
      });

      assert.equal(lowerProgressSave.completionChanged, false);
      assert.equal(isBookCompleted(book.id), true);

      addFavoriteBook(book.id);
      assert.equal(getBookDetail(book.id)?.book.isCompleted, true);
      assert.equal(getHomeCatalog().currentlyReading?.isCompleted, true);
      assert.equal(getShelfCatalogPage(shelf.id, 0, 20)?.books.items[0]?.isCompleted, true);
      assert.equal(getFavoriteCatalogPage(0, 20).items[0]?.isCompleted, true);
      const libraryBook = getLibraryCatalogPage(0, 20).items.find(
        (item) => item.type === 'book' && item.book.id === book.id,
      );
      assert.equal(libraryBook?.type === 'book' && libraryBook.book.isCompleted, true);
    } finally {
      process.chdir(originalCwd);
    }
  });
});

async function withTempDirectory(callback: (tempDirectoryPath: string) => Promise<void>) {
  const tempDirectoryPath = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'koyomi-completed-book-test-'));

  try {
    await callback(tempDirectoryPath);
  } finally {
    await fs.promises.rm(tempDirectoryPath, {force: true, recursive: true});
  }
}
