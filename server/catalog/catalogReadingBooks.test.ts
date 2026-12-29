import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import JSZip from 'jszip';
import sharp from 'sharp';

async function writeTestCbz(filePath: string, background: string) {
  const zip = new JSZip();
  const image = await sharp({
    create: {width: 120, height: 180, channels: 3, background},
  }).png().toBuffer();
  zip.file('001.png', image);
  await fs.writeFile(filePath, await zip.generateAsync({type: 'nodebuffer'}));
}

test('recently reading collapses manga and novel series to their latest read volume across home and library', async (t) => {
  const cwd = process.cwd();
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'reading-series-dedup-'));
  process.chdir(root);
  t.after(async () => {
    process.chdir(cwd);
    await fs.rm(root, {recursive: true, force: true});
  });

  const {database} = await import('../database.js');
  const {listBooksByShelfId} = await import('../books/bookRepository.js');
  const {getActiveBookFileByBookId, getBookContentRevision} = await import('../books/bookFileRepository.js');
  const {createShelf} = await import('../library/shelfRepository.js');
  const {saveReadingProgress} = await import('../library/readingProgressService.js');
  const {scanShelf} = await import('../scanning/shelfScanner.js');
  const {getHomeCatalog} = await import('./homeCatalogService.js');
  const {getLibraryCatalog} = await import('./libraryCatalogService.js');

  const mangaDir = path.join(root, 'manga', 'StarSaga');
  await fs.mkdir(mangaDir, {recursive: true});
  await writeTestCbz(path.join(mangaDir, 'StarSaga Vol 01.cbz'), '#1e40af');
  await writeTestCbz(path.join(mangaDir, 'StarSaga Vol 02.cbz'), '#ea580c');

  const novelDir = path.join(root, 'novels', 'Moonlight');
  await fs.mkdir(novelDir, {recursive: true});
  await fs.writeFile(path.join(novelDir, 'Moonlight 1.txt'), 'Chapter 1\n\nOpening line.');
  await fs.writeFile(path.join(novelDir, 'Moonlight 2.txt'), 'Chapter 1\n\nSecond volume.');
  await fs.writeFile(path.join(root, 'novels', 'Standalone.txt'), 'Chapter 1\n\nSolo story.');

  const mangaShelf = createShelf({name: 'Manga', bookType: 'Manga', uploadsPath: './manga', watchedPath: ''});
  const novelShelf = createShelf({name: 'Novels', bookType: 'NovelPublished', uploadsPath: './novels', watchedPath: ''});
  assert.deepEqual((await scanShelf(mangaShelf)).errors, []);
  assert.deepEqual((await scanShelf(novelShelf)).errors, []);

  const mangaBooks = listBooksByShelfId(mangaShelf.id).sort((a, b) => a.title.localeCompare(b.title));
  const [mangaVol1, mangaVol2] = mangaBooks;
  assert.equal(mangaBooks.length, 2);

  const novelBooks = listBooksByShelfId(novelShelf.id);
  const novelVol1 = novelBooks.find((book) => book.title.includes('1'))!;
  const novelVol2 = novelBooks.find((book) => book.title.includes('2'))!;
  const standaloneNovel = novelBooks.find((book) => book.title === 'Standalone')!;

  const save = async (bookId: string, chapterId: string, chapterTitle: string, progress: number) => {
    await new Promise((resolve) => setTimeout(resolve, 2));
    saveReadingProgress({
      bookId,
      contentRevision: getBookContentRevision(bookId),
      chapterId,
      chapterTitle,
      paragraphIndex: 0,
      paragraphOffsetPx: 0,
      chapterProgress: progress,
      bookProgress: progress,
    });
  };

  const vol1File = getActiveBookFileByBookId(mangaVol1.id)!;
  const vol2File = getActiveBookFileByBookId(mangaVol2.id)!;

  await save(standaloneNovel.id, 'txt-chapter-1', 'Chapter 1', 0.3);
  await save(novelVol1.id, 'txt-chapter-1', 'Chapter 1', 1);
  await save(novelVol2.id, 'txt-chapter-1', 'Chapter 1', 0.4);
  await save(mangaVol1.id, vol1File.id, mangaVol1.title, 1);
  await save(mangaVol2.id, vol2File.id, mangaVol2.title, 0.5);

  const home = getHomeCatalog();
  assert.equal(home.currentlyReading?.id, mangaVol2.id);
  assert.equal(home.currentlyReading?.coverThumbnail, mangaVol2.coverThumbnail);
  assert.deepEqual(
    home.recentlyReading.map((book) => book.id),
    [mangaVol2.id, novelVol2.id, standaloneNovel.id],
  );

  const library = getLibraryCatalog();
  assert.equal(library.currentlyReading?.id, mangaVol2.id);
  assert.deepEqual(
    library.recentlyReading.map((book) => book.id),
    [mangaVol2.id, novelVol2.id, standaloneNovel.id],
  );

  // Returning to an earlier volume in the same series makes that volume the single entry for the series.
  await save(mangaVol1.id, vol1File.id, mangaVol1.title, 0.25);
  const homeAfterReturn = getHomeCatalog();
  assert.equal(homeAfterReturn.currentlyReading?.id, mangaVol1.id);
  assert.equal(homeAfterReturn.currentlyReading?.coverThumbnail, mangaVol1.coverThumbnail);
  assert.deepEqual(
    homeAfterReturn.recentlyReading.map((book) => book.id),
    [mangaVol1.id, novelVol2.id, standaloneNovel.id],
  );

  database.close();
});
