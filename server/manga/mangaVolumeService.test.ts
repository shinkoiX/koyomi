import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import JSZip from 'jszip';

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
      const volume10 = await createVolumeFile(createBookFile, shelf.id, book.id, 'Series Vol 10.cbz', 'series-vol-10', 10);
      const volume2 = await createVolumeFile(createBookFile, shelf.id, book.id, 'Series Vol 2.cbz', 'series-vol-2', 2);
      const volume1 = await createVolumeFile(createBookFile, shelf.id, book.id, 'Series Vol 1.cbz', 'series-vol-1', 1);
      const missingVolume = await createVolumeFile(createBookFile, shelf.id, book.id, 'Series Vol 3.cbz', 'series-vol-3', 3);

      markBookFileMissing(missingVolume.id, new Date().toISOString());

      assert.deepEqual(await getMangaBookVolumes(book.id), {
        bookId: book.id,
        chapters: [
          {coverThumbnail: '/api/assets/covers/series-vol-1.thumb.webp', id: volume1.id, isCompleted: false, order: 0, pageCount: 1, title: 'Series Vol 1', volume: {title: 'Series', number: 1}},
          {coverThumbnail: '/api/assets/covers/series-vol-2.thumb.webp', id: volume2.id, isCompleted: false, order: 1, pageCount: 2, title: 'Series Vol 2', volume: {title: 'Series', number: 2}},
          {coverThumbnail: '/api/assets/covers/series-vol-10.thumb.webp', id: volume10.id, isCompleted: false, order: 2, pageCount: 10, title: 'Series Vol 10', volume: {title: 'Series', number: 10}},
        ],
      });
      assert.ok((await fs.promises.stat(path.join(tempDirectoryPath, 'data/covers/series-vol-1.thumb.webp'))).size > 0);
      for (const number of [1.5, 0.5, 0]) {
        await createVolumeFile(createBookFile, shelf.id, book.id, `Series 第${number}巻.cbz`, `part-${number}`, 1);
      }
      const updated = await getMangaBookVolumes(book.id);
      assert.deepEqual(updated.chapters.map((item) => item.volume?.number), [0, 0.5, 1, 1.5, 2, 10]);
      assert.equal(updated.chapters[2].id, volume1.id);
      const {getMangaBookVolumeFileRecords} = await import('./mangaVolumeService.js');
      assert.deepEqual(getMangaBookVolumeFileRecords(book.id).map((v) => v.id), updated.chapters.map((v) => v.id));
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
    pageCount,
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
  const tempDirectoryPath = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'koyomi-manga-volumes-test-'));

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
