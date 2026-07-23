import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

test('persists manga volume completion and derives whole-book completion', async () => {
  await withTempDirectory(async () => {
    const {createBookFile, getBookContentRevision} = await import('../books/bookFileRepository.js');
    const {createBook} = await import('../books/bookRepository.js');
    const {isBookCompleted} = await import('../library/completedBookRepository.js');
    const {saveReadingProgress} = await import('../library/readingProgressService.js');
    const {createShelf} = await import('../library/shelfRepository.js');
    const {listCompletedMangaVolumeIds} = await import('./mangaVolumeCompletionRepository.js');
    const {
      clearAllMangaVolumesCompleted,
      clearMangaVolumesCompleted,
      markAllMangaVolumesCompleted,
      markMangaVolumesCompleted,
    } = await import('./mangaVolumeCompletionService.js');
    const shelf = createShelf({
      bookType: 'Manga',
      name: 'Completed Manga Shelf',
      uploadsPath: './library/uploads',
      watchedPath: '',
    });
    const book = createBook({
      author: 'Manga Author',
      contentFingerprint: 'manga-series',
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
      title: 'Completed Manga',
    });
    const volume2 = createVolume(createBookFile, shelf.id, book.id, 'Volume 2.cbz', 'volume-2');
    const volume1 = createVolume(createBookFile, shelf.id, book.id, 'Volume 1.cbz', 'volume-1');

    assert.deepEqual(listCompletedMangaVolumeIds(book.id), []);
    assert.equal(markMangaVolumesCompleted(book.id, volume2.id, 'volume')?.volumeCompletionChanged, true);
    assert.deepEqual(listCompletedMangaVolumeIds(book.id), [volume2.id]);
    assert.equal(isBookCompleted(book.id), false);

    assert.equal(markMangaVolumesCompleted(book.id, volume2.id, 'through')?.bookCompletionChanged, true);
    assert.deepEqual(new Set(listCompletedMangaVolumeIds(book.id)), new Set([volume1.id, volume2.id]));
    assert.equal(isBookCompleted(book.id), true);

    assert.equal(clearMangaVolumesCompleted(book.id, volume1.id, 'volume')?.bookCompletionChanged, true);
    assert.deepEqual(listCompletedMangaVolumeIds(book.id), [volume2.id]);
    assert.equal(isBookCompleted(book.id), false);

    assert.equal(markAllMangaVolumesCompleted(book.id)?.bookCompletionChanged, true);
    assert.equal(isBookCompleted(book.id), true);
    assert.equal(clearAllMangaVolumesCompleted(book.id)?.bookCompletionChanged, true);
    assert.deepEqual(listCompletedMangaVolumeIds(book.id), []);
    assert.equal(isBookCompleted(book.id), false);

    assert.equal(markAllMangaVolumesCompleted(book.id)?.bookCompletionChanged, true);
    assert.equal(clearMangaVolumesCompleted(book.id, volume2.id, 'through')?.bookCompletionChanged, true);
    assert.deepEqual(listCompletedMangaVolumeIds(book.id), []);
    assert.equal(isBookCompleted(book.id), false);

    const contentRevision = getBookContentRevision(book.id);
    const progressInput = {
      bookId: book.id,
      chapterProgress: 1,
      chapterTitle: 'Volume',
      contentRevision,
      paragraphIndex: 1,
      paragraphOffsetPx: 0,
    };

    const firstVolumeProgress = saveReadingProgress({
      ...progressInput,
      bookProgress: 0.5,
      chapterId: volume1.id,
    });
    assert.equal(firstVolumeProgress.volumeCompletionChanged, true);
    assert.equal(isBookCompleted(book.id), false);

    const secondVolumeProgress = saveReadingProgress({
      ...progressInput,
      bookProgress: 1,
      chapterId: volume2.id,
    });
    assert.equal(secondVolumeProgress.volumeCompletionChanged, true);
    assert.equal(secondVolumeProgress.completionChanged, true);
    assert.equal(isBookCompleted(book.id), true);

    const lowerProgress = saveReadingProgress({
      ...progressInput,
      bookProgress: 0.75,
      chapterId: volume2.id,
      chapterProgress: 0.5,
    });
    assert.equal(lowerProgress.volumeCompletionChanged, false);
    assert.equal(isBookCompleted(book.id), true);
  });
});

function createVolume(
  createBookFile: typeof import('../books/bookFileRepository.js').createBookFile,
  shelfId: string,
  bookId: string,
  fileName: string,
  contentFingerprint: string,
) {
  return createBookFile({
    bookId,
    contentFingerprint,
    fileMtime: Date.now(),
    fileName,
    fileSize: 100,
    lastScannedAt: new Date().toISOString(),
    shelfId,
    sourceType: 'upload',
    storedPath: `./library/uploads/${fileName}`,
  });
}

async function withTempDirectory(callback: () => Promise<void>) {
  const originalCwd = process.cwd();
  const tempDirectoryPath = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'koyomi-manga-completion-test-'));

  try {
    process.chdir(tempDirectoryPath);
    await callback();
  } finally {
    process.chdir(originalCwd);
    await fs.promises.rm(tempDirectoryPath, {force: true, recursive: true});
  }
}
