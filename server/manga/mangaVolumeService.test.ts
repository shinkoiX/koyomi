import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

test('builds manga volumes from active book files in natural title order', async () => {
  await withTempDirectory(async (tempDirectoryPath) => {
    const originalCwd = process.cwd();

    try {
      process.chdir(tempDirectoryPath);

      const {createBook} = await import('../books/bookRepository.js');
      const {createBookFile, markBookFileMissing} = await import('../books/bookFileRepository.js');
      const {createShelf} = await import('../library/shelfRepository.js');
      const {getMangaBookVolumes} = await import('./mangaVolumeService.js');
      const shelf = createShelf({
        bookType: 'Manga',
        name: 'Manga Shelf',
        uploadsPath: './library/uploads',
        watchedPath: './library/watched',
      });
      const book = createBook({
        author: 'Unknown author',
        contentFingerprint: 'series-fingerprint',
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
        title: 'Series',
      });
      const volume10 = createVolumeFile(createBookFile, shelf.id, book.id, 'Series Vol 10.cbz');
      const volume2 = createVolumeFile(createBookFile, shelf.id, book.id, 'Series Vol 2.cbz');
      const volume1 = createVolumeFile(createBookFile, shelf.id, book.id, 'Series Vol 1.cbz');
      const missingVolume = createVolumeFile(createBookFile, shelf.id, book.id, 'Series Vol 3.cbz');

      markBookFileMissing(missingVolume.id, new Date().toISOString());

      assert.deepEqual(getMangaBookVolumes(book.id), {
        bookId: book.id,
        chapters: [
          {id: volume1.id, order: 0, title: 'Series Vol 1'},
          {id: volume2.id, order: 1, title: 'Series Vol 2'},
          {id: volume10.id, order: 2, title: 'Series Vol 10'},
        ],
      });
    } finally {
      process.chdir(originalCwd);
    }
  });
});

function createVolumeFile(
  createBookFile: typeof import('../books/bookFileRepository.js').createBookFile,
  shelfId: string,
  bookId: string,
  fileName: string,
) {
  return createBookFile({
    bookId,
    contentFingerprint: `${fileName}-fingerprint`,
    fileMtime: Date.now(),
    fileName,
    fileSize: 1024,
    lastScannedAt: new Date().toISOString(),
    shelfId,
    sourceType: 'upload',
    storedPath: `./library/uploads/${fileName}`,
  });
}

async function withTempDirectory(callback: (tempDirectoryPath: string) => Promise<void>) {
  const tempDirectoryPath = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'koyomi-manga-volumes-test-'));

  try {
    await callback(tempDirectoryPath);
  } finally {
    await fs.promises.rm(tempDirectoryPath, {force: true, recursive: true});
  }
}
