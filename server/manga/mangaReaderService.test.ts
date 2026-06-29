import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import JSZip from 'jszip';

test('builds manga reader payload and serves cached webp pages', async () => {
  await withTempDirectory(async (tempDirectoryPath) => {
    const originalCwd = process.cwd();

    try {
      process.chdir(tempDirectoryPath);

      const {createBook} = await import('../books/bookRepository.js');
      const {createBookFile, markBookFileMissing} = await import('../books/bookFileRepository.js');
      const {createShelf} = await import('../library/shelfRepository.js');
      const {upsertReadingProgress} = await import('../library/readingProgressRepository.js');
      const {ReaderResourceUnavailableError} = await import('../readerErrors.js');
      const {getMangaReaderBook, getMangaReaderPage} = await import('./mangaReaderService.js');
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
      const volume2 = await createVolumeFile(createBookFile, shelf.id, book.id, 'Series Vol 2.cbz', 'series-vol-2', 2);
      const volume1 = await createVolumeFile(createBookFile, shelf.id, book.id, 'Series Vol 1.cbz', 'series-vol-1', 1);

      upsertReadingProgress({
        bookId: book.id,
        bookProgress: 0.75,
        chapterId: volume2.id,
        chapterProgress: 1,
        chapterTitle: 'Series Vol 2',
        paragraphIndex: 1,
        paragraphOffsetPx: 0,
      });

      assert.deepEqual(await getMangaReaderBook(book.id), {
        author: 'Unknown author',
        bookId: book.id,
        pages: [
          {imageUrl: `/api/books/${book.id}/manga/volumes/${volume2.id}/pages/0.webp?v=series-vol-2`, index: 0},
          {imageUrl: `/api/books/${book.id}/manga/volumes/${volume2.id}/pages/1.webp?v=series-vol-2`, index: 1},
        ],
        readerKind: 'manga',
        selectedVolumeId: volume2.id,
        selectedVolumeTitle: 'Series Vol 2',
        title: 'Series',
        volumes: [
          {coverThumbnail: '/api/assets/covers/series-vol-1.thumb.webp', id: volume1.id, order: 0, pageCount: 1, title: 'Series Vol 1'},
          {coverThumbnail: '/api/assets/covers/series-vol-2.thumb.webp', id: volume2.id, order: 1, pageCount: 2, title: 'Series Vol 2'},
        ],
      });

      assert.equal((await getMangaReaderBook(book.id, volume1.id))?.selectedVolumeId, volume1.id);

      const page = await getMangaReaderPage(book.id, volume2.id, 1);

      assert.equal(page.contentType, 'image/webp');
      assert.equal(page.buffer.subarray(0, 4).toString('ascii'), 'RIFF');
      assert.equal(page.buffer.subarray(8, 12).toString('ascii'), 'WEBP');
      assert.ok((await fs.promises.stat(path.join(tempDirectoryPath, 'data/manga-pages/series-vol-2/1.webp'))).size > 0);
      await assert.rejects(() => getMangaReaderPage(book.id, volume2.id, 99), ReaderResourceUnavailableError);

      markBookFileMissing(volume2.id, new Date().toISOString());
      await assert.rejects(() => getMangaReaderPage(book.id, volume2.id, 0), ReaderResourceUnavailableError);
    } finally {
      process.chdir(originalCwd);
    }
  });
});

async function createVolumeFile(
  createBookFile: typeof import('../books/bookFileRepository.js').createBookFile,
  shelfId: string,
  bookId: string,
  fileName: string,
  contentFingerprint: string,
  pageCount: number,
) {
  await writeMangaArchive(path.join(process.cwd(), 'library/uploads', fileName), createMangaEntries(pageCount));

  return createBookFile({
    bookId,
    contentFingerprint,
    fileMtime: Date.now(),
    fileName,
    fileSize: 1024,
    lastScannedAt: new Date().toISOString(),
    shelfId,
    sourceType: 'upload',
    storedPath: `./library/uploads/${fileName}`,
  });
}

function createMangaEntries(pageCount: number) {
  return Object.fromEntries(
    Array.from({length: pageCount}, (_, index) => [
      `${String(index + 1).padStart(3, '0')}.png`,
      onePixelPngBuffer,
    ]),
  );
}

async function writeMangaArchive(mangaPath: string, entries: Record<string, Buffer>) {
  const zip = new JSZip();

  for (const [entryPath, content] of Object.entries(entries)) {
    zip.file(entryPath, content);
  }

  await fs.promises.mkdir(path.dirname(mangaPath), {recursive: true});
  await fs.promises.writeFile(mangaPath, await zip.generateAsync({type: 'nodebuffer'}));
}

async function withTempDirectory(callback: (tempDirectoryPath: string) => Promise<void>) {
  const tempDirectoryPath = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'koyomi-manga-reader-test-'));

  try {
    await callback(tempDirectoryPath);
  } finally {
    await fs.promises.rm(tempDirectoryPath, {force: true, recursive: true});
  }
}

const onePixelPngBuffer = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p9sAAAAASUVORK5CYII=',
  'base64',
);
