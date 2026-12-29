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

test('recently reading manga updates cover to the currently read volume and falls back safely', async (t) => {
  const cwd = process.cwd();
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'reading-manga-cover-'));
  process.chdir(root);
  t.after(async () => {
    process.chdir(cwd);
    await fs.rm(root, {recursive: true, force: true});
  });

  const {database} = await import('../database.js');
  const {listBooksByShelfId} = await import('../books/bookRepository.js');
  const {getBookContentRevision, listBookFilesByBookId} = await import('../books/bookFileRepository.js');
  const {getCoverThumbnailAssetPaths} = await import('../epub/coverAssetProcessor.js');
  const {createShelf} = await import('../library/shelfRepository.js');
  const {saveReadingProgress} = await import('../library/readingProgressService.js');
  const {scanShelf} = await import('../scanning/shelfScanner.js');
  const {getBookDetail, getHomeCatalog} = await import('./homeCatalogService.js');
  const {getLibraryCatalog} = await import('./libraryCatalogService.js');

  const seriesDir = path.join(root, 'library', 'MultiVol');
  await fs.mkdir(seriesDir, {recursive: true});
  await writeTestCbz(path.join(seriesDir, 'Vol 01.cbz'), '#1e40af');
  await writeTestCbz(path.join(seriesDir, 'Vol 02.cbz'), '#ea580c');

  const shelf = createShelf({
    name: 'Manga',
    bookType: 'Manga',
    uploadsPath: './library',
    watchedPath: '',
  });
  assert.deepEqual((await scanShelf(shelf)).errors, []);

  const [mangaBook] = listBooksByShelfId(shelf.id);
  const [vol1File, vol2File] = listBookFilesByBookId(mangaBook.id)
    .sort((left, right) => left.fileName.localeCompare(right.fileName));
  const vol1Thumb = getCoverThumbnailAssetPaths(vol1File).publicPath;
  const vol2Thumb = getCoverThumbnailAssetPaths(vol2File);

  // Reading Vol 1 preserves the primary book cover and thumbnail.
  saveReadingProgress({
    bookId: mangaBook.id,
    contentRevision: getBookContentRevision(mangaBook.id),
    chapterId: vol1File.id,
    chapterTitle: 'Vol 01',
    paragraphIndex: 0,
    paragraphOffsetPx: 0,
    chapterProgress: 0.5,
    bookProgress: 0.25,
  });

  const homeVol1 = getHomeCatalog();
  assert.equal(homeVol1.currentlyReading?.coverThumbnail, vol1Thumb);
  assert.equal(homeVol1.currentlyReading?.cover, mangaBook.cover);

  // Advancing to Vol 2 updates cover and coverThumbnail in home, library, and detail projections.
  saveReadingProgress({
    bookId: mangaBook.id,
    contentRevision: getBookContentRevision(mangaBook.id),
    chapterId: vol2File.id,
    chapterTitle: 'Vol 02',
    paragraphIndex: 0,
    paragraphOffsetPx: 0,
    chapterProgress: 0.5,
    bookProgress: 0.75,
  });

  const homeVol2 = getHomeCatalog();
  assert.equal(homeVol2.currentlyReading?.chapter, 'Vol 02');
  assert.equal(homeVol2.currentlyReading?.coverThumbnail, vol2Thumb.publicPath);
  assert.equal(homeVol2.currentlyReading?.cover, vol2Thumb.publicPath);
  assert.equal(homeVol2.recentlyReading[0]?.coverThumbnail, vol2Thumb.publicPath);
  assert.equal(homeVol2.recentlyReading[0]?.cover, vol2Thumb.publicPath);
  // Recently added retains the primary catalog cover.
  assert.equal(homeVol2.recentlyAdded[0]?.coverThumbnail, vol1Thumb);

  const libraryVol2 = getLibraryCatalog();
  assert.equal(libraryVol2.currentlyReading?.coverThumbnail, vol2Thumb.publicPath);
  assert.equal(libraryVol2.recentlyReading[0]?.coverThumbnail, vol2Thumb.publicPath);
  assert.equal(libraryVol2.shelfBooksByShelfId[shelf.id][0]?.coverThumbnail, vol2Thumb.publicPath);
  assert.equal(getBookDetail(mangaBook.id)?.book.coverThumbnail, vol2Thumb.publicPath);

  // Removing the Vol 2 thumbnail falls back safely to the book's primary cover.
  await fs.rm(vol2Thumb.filePath);
  const homeFallback = getHomeCatalog();
  assert.equal(homeFallback.currentlyReading?.coverThumbnail, vol1Thumb);
  assert.equal(homeFallback.currentlyReading?.cover, mangaBook.cover);

  database.close();
});
