import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import JSZip from 'jszip';

test('skips unchanged EPUB files on subsequent scans', async () => {
  await withTempDirectory(async (tempDirectoryPath) => {
    const originalCwd = process.cwd();

    try {
      process.chdir(tempDirectoryPath);

      const {listBookFilesByShelfId} = await import('../books/bookFileRepository.js');
      const {listBooksByShelfId} = await import('../books/bookRepository.js');
      const {getLibraryCatalog, getShelfCatalogPage, getShelfCollectionDetail} = await import('../catalogService.js');
      const {database} = await import('../database.js');
      const {isBookCompleted, markBookCompleted} = await import('../library/completedBookRepository.js');
      const {createShelf} = await import('../library/shelfRepository.js');
      const {listSeriesBooks} = await import('../metadata/navigationRepository.js');
      const {scanShelf} = await import('./shelfScanner.js');

      const uploadsDirectoryPath = path.join(tempDirectoryPath, 'uploads');
      const epubPath = path.join(uploadsDirectoryPath, 'book.epub');

      await fs.promises.mkdir(uploadsDirectoryPath, {recursive: true});
      await writeEpub(epubPath, {
        opf: `
          <package xmlns:dc="http://purl.org/dc/elements/1.1/">
            <metadata>
              <dc:title>Incremental Scan</dc:title>
            </metadata>
            <manifest></manifest>
          </package>
        `,
        opfPath: 'content.opf',
      });

      const shelf = createShelf({
        bookType: 'NovelPublished',
        name: `Incremental Scan ${Date.now()}`,
        uploadsPath: './uploads',
        watchedPath: '',
      });

      const firstResult = await scanShelf(shelf);
      const secondResult = await scanShelf(shelf);

      assert.equal(firstResult.scannedFileCount, 1);
      assert.equal(firstResult.importedBookCount, 1);
      assert.equal(firstResult.unchangedFileCount, 0);
      assert.equal(firstResult.updatedFileCount, 0);

      assert.equal(secondResult.scannedFileCount, 1);
      assert.equal(secondResult.importedBookCount, 0);
      assert.equal(secondResult.updatedFileCount, 0);
      assert.equal(secondResult.unchangedFileCount, 1);
      assert.deepEqual(secondResult.errors, []);

      const mangaUploadsDirectoryPath = path.join(tempDirectoryPath, 'manga-uploads');
      await writeMangaArchive(path.join(mangaUploadsDirectoryPath, 'OnePiece', 'onepiece-v2.cbz'), {
        '002.png': onePixelPngBuffer,
      });
      await writeMangaArchive(path.join(mangaUploadsDirectoryPath, 'OnePiece', 'onepiece-v1.cbz'), {
        '001.png': onePixelPngBuffer,
      });
      await fs.promises.writeFile(path.join(mangaUploadsDirectoryPath, 'notes.txt'), 'not a manga archive');

      const mangaShelf = createShelf({
        bookType: 'Manga',
        name: `Manga Scan ${Date.now()}`,
        uploadsPath: './manga-uploads',
        watchedPath: '',
      });
      const mangaScanResult = await scanShelf(mangaShelf);
      const mangaBooks = listBooksByShelfId(mangaShelf.id).sort((a, b) => a.title.localeCompare(b.title));
      const mangaBookFiles = listBookFilesByShelfId(mangaShelf.id);
      const mangaCatalogPage = getShelfCatalogPage(mangaShelf.id, 0, 20);

      assert.equal(mangaScanResult.scannedFileCount, 2);
      assert.equal(mangaScanResult.skippedFileCount, 1);
      assert.equal(mangaScanResult.importedBookCount, 2);
      assert.equal(mangaScanResult.duplicateFileCount, 0);
      assert.deepEqual(mangaScanResult.errors, []);
      assert.equal(mangaBooks.length, 2);
      assert.deepEqual(mangaBooks.map((book) => book.title), ['onepiece-v1', 'onepiece-v2']);
      assert.ok(mangaBooks.every((book) => book.cover !== ''));
      assert.equal(mangaBookFiles.length, 2);
      assert.ok(mangaBookFiles.every((bookFile) => {
        const owner = mangaBooks.find((book) => book.id === bookFile.bookId);
        return owner?.contentFingerprint === bookFile.contentFingerprint;
      }));
      assert.ok(mangaBookFiles.every((bookFile) => bookFile.pageCount === 1));
      assert.deepEqual(listSeriesBooks(mangaBooks[0].id).map((book) => book.id), mangaBooks.map((book) => book.id));
      for (const bookFile of mangaBookFiles) {
        const thumbnailPath = path.join(tempDirectoryPath, 'data/covers', `${bookFile.contentFingerprint}.thumb.webp`);

        assert.ok((await fs.promises.stat(thumbnailPath)).size > 0);
      }
      assert.equal(mangaCatalogPage?.collections.length, 1);
      assert.equal(mangaCatalogPage?.books.items.length, 0);
      assert.equal(mangaCatalogPage?.totalBookCount, 2);
      const series = mangaCatalogPage!.collections[0];
      assert.equal(series.name, 'OnePiece');
      assert.equal(series.bookCount, 2);
      assert.equal(series.id, 'upload:OnePiece');
      const overview = getShelfCollectionDetail(mangaShelf.id, series.id);
      assert.deepEqual(overview?.books.map((book) => book.id), mangaBooks.map((book) => book.id));
      assert.equal(overview?.covers.length, 2);
      const snapshot = getLibraryCatalog();
      assert.equal(snapshot.shelfCards.find((item) => item.id === mangaShelf.id)?.count, 2);
      assert.deepEqual(snapshot.shelfCollectionBookIdsByShelfId[mangaShelf.id][series.id], mangaBooks.map((book) => book.id));
      assert.equal(snapshot.shelfBooksByShelfId[mangaShelf.id].length, 2);
      assert.deepEqual(snapshot.shelfStandaloneBooksByShelfId[mangaShelf.id], []);

      const [vol1Book, vol2Book] = mangaBooks;
      markBookCompleted(vol1Book.id);
      markBookCompleted(vol2Book.id);
      assert.equal(isBookCompleted(vol1Book.id), true);
      assert.equal(isBookCompleted(vol2Book.id), true);

      database.prepare('UPDATE book_files SET page_count = 0 WHERE id = ?').run(mangaBookFiles[0].id);
      const unchangedMangaScanResult = await scanShelf(mangaShelf);
      assert.equal(unchangedMangaScanResult.unchangedFileCount, 1);
      assert.equal(unchangedMangaScanResult.updatedFileCount, 1);
      assert.ok(listBookFilesByShelfId(mangaShelf.id).every((bookFile) => bookFile.pageCount === 1));
      assert.equal(isBookCompleted(vol1Book.id), true);
      assert.equal(isBookCompleted(vol2Book.id), true);

      await writeMangaArchive(path.join(mangaUploadsDirectoryPath, 'OnePiece', 'onepiece-v3.cbz'), {
        '003.png': onePixelPngBuffer,
      });
      await scanShelf(mangaShelf);
      const mangaFilesAfterNewVolume = listBookFilesByShelfId(mangaShelf.id);
      const newVolume = mangaFilesAfterNewVolume.find((bookFile) => bookFile.fileName === 'onepiece-v3.cbz');

      assert.ok(newVolume);
      assert.equal(getShelfCollectionDetail(mangaShelf.id, series.id)?.bookCount, 3);
      assert.equal(isBookCompleted(newVolume.bookId), false);
      assert.equal(isBookCompleted(vol1Book.id), true);
      assert.equal(isBookCompleted(vol2Book.id), true);

      markBookCompleted(newVolume.bookId);
      await writeMangaArchive(path.join(mangaUploadsDirectoryPath, 'OnePiece', 'onepiece-v2.cbz'), {
        '002.png': onePixelPngBuffer,
        '002-extra.png': onePixelPngBuffer,
      });
      await scanShelf(mangaShelf);
      const replacedVolume = listBookFilesByShelfId(mangaShelf.id)
        .find((bookFile) => bookFile.fileName === 'onepiece-v2.cbz');

      assert.ok(replacedVolume);
      assert.equal(replacedVolume.pageCount, 2);
      assert.equal(isBookCompleted(replacedVolume.bookId), false);
      assert.equal(isBookCompleted(vol1Book.id), true);

      markBookCompleted(vol2Book.id);
      const volume3Path = path.join(mangaUploadsDirectoryPath, 'OnePiece', 'onepiece-v3.cbz');

      await fs.promises.unlink(volume3Path);
      await scanShelf(mangaShelf);
      assert.equal(getShelfCollectionDetail(mangaShelf.id, series.id)?.bookCount, 2);
      assert.equal(isBookCompleted(vol1Book.id), true);
      assert.equal(isBookCompleted(vol2Book.id), true);

      await writeMangaArchive(volume3Path, {
        '003.png': onePixelPngBuffer,
      });
      await scanShelf(mangaShelf);
      const restoredVolume = listBookFilesByShelfId(mangaShelf.id)
        .find((bookFile) => bookFile.fileName === 'onepiece-v3.cbz');

      assert.ok(restoredVolume);
      assert.equal(getShelfCollectionDetail(mangaShelf.id, series.id)?.bookCount, 3);

      const nestedMangaDirectoryPath = path.join(tempDirectoryPath, 'nested-manga-uploads');
      await writeMangaArchive(path.join(nestedMangaDirectoryPath, 'Jump', 'OnePiece', 'onepiece-v1.cbz'), {
        '001.png': onePixelPngBuffer,
      });
      await writeMangaArchive(path.join(nestedMangaDirectoryPath, 'Root.cbz'), {
        'root.png': onePixelPngBuffer,
      });
      const nestedMangaShelf = createShelf({
        bookType: 'Manga',
        name: `Nested Manga Scan ${Date.now()}`,
        uploadsPath: './nested-manga-uploads',
        watchedPath: '',
      });
      await scanShelf(nestedMangaShelf);
      const nestedCatalogPage = getShelfCatalogPage(nestedMangaShelf.id, 0, 20);
      const collection = nestedCatalogPage?.collections[0];
      const collectionDetail = collection
        ? getShelfCollectionDetail(nestedMangaShelf.id, collection.id)
        : null;

      assert.equal(nestedCatalogPage?.collections.length, 1);
      assert.equal(collection?.name, 'Jump');
      assert.equal(collectionDetail?.books.length, 1);
      assert.equal(collectionDetail?.books[0].title, 'onepiece-v1');
      assert.equal(nestedCatalogPage?.books.items.length, 1);
      assert.equal(nestedCatalogPage?.books.items[0].title, 'Root');

      const badMangaDirectoryPath = path.join(tempDirectoryPath, 'bad-manga-uploads');
      await writeMangaArchive(path.join(badMangaDirectoryPath, 'Broken.cbz'), {
        'readme.txt': Buffer.from('no images'),
      });
      const badMangaShelf = createShelf({
        bookType: 'Manga',
        name: `Bad Manga Scan ${Date.now()}`,
        uploadsPath: './bad-manga-uploads',
        watchedPath: '',
      });
      const badMangaScanResult = await scanShelf(badMangaShelf);
      const badMangaBooks = listBooksByShelfId(badMangaShelf.id);

      assert.equal(badMangaScanResult.scannedFileCount, 1);
      assert.equal(badMangaScanResult.importedBookCount, 1);
      assert.equal(badMangaScanResult.errors.length, 1);
      assert.equal(badMangaBooks.length, 1);
      assert.equal(badMangaBooks[0].title, 'Broken');
      assert.equal(badMangaBooks[0].cover, '');

      const {updateShelf} = await import('../library/shelfRepository.js');
      const {pruneOutOfScopeShelfBookFiles} = await import('./shelfScanner.js');
      const oldMangaDirectoryPath = path.join(tempDirectoryPath, 'old-manga-root');
      const newMangaDirectoryPath = path.join(tempDirectoryPath, 'new-manga-root');

      await writeMangaArchive(path.join(oldMangaDirectoryPath, 'OldSeries', 'v1.cbz'), {
        '001.png': onePixelPngBuffer,
      });
      await writeMangaArchive(path.join(newMangaDirectoryPath, '[Author] OldSeries', 'v1.cbz'), {
        '001.png': onePixelPngBuffer,
      });

      const relocatableShelf = createShelf({
        bookType: 'Manga',
        name: `Relocatable Manga ${Date.now()}`,
        uploadsPath: './old-manga-root',
        watchedPath: '',
      });
      await scanShelf(relocatableShelf);
      assert.equal(listBooksByShelfId(relocatableShelf.id).length, 1);
      assert.equal(listBooksByShelfId(relocatableShelf.id)[0].title, 'v1');

      const relocatedShelf = updateShelf(relocatableShelf.id, {
        bookType: 'Manga',
        name: relocatableShelf.name,
        uploadsPath: './new-manga-root',
        watchedPath: '',
      });
      const pruneSummary = pruneOutOfScopeShelfBookFiles(relocatedShelf);

      assert.equal(pruneSummary.deletedFileCount, 1);
      assert.equal(pruneSummary.deletedBookCount, 1);
      assert.equal(listBooksByShelfId(relocatableShelf.id).length, 0);
      assert.equal(listBookFilesByShelfId(relocatableShelf.id).length, 0);

      await scanShelf(relocatedShelf);
      const relocatedBooks = listBooksByShelfId(relocatableShelf.id);
      assert.equal(relocatedBooks.length, 1);
      assert.equal(relocatedBooks[0].title, 'v1');

      const {getMangaReaderBook, getMangaReaderPage} = await import('../manga/mangaReaderService.js');
      const {getMangaVolumeDownload} = await import('../books/bookDownloadService.js');
      const looseMangaRootPath = path.join(tempDirectoryPath, 'loose-manga-root');
      const mixedSeriesPath = path.join(looseMangaRootPath, '[Author] MixedSeries');
      const looseVolDirPath = path.join(mixedSeriesPath, '[Author] MixedSeries Vol.02');

      await writeMangaArchive(path.join(mixedSeriesPath, '[Author] MixedSeries Vol.01.cbz'), {
        '001.png': onePixelPngBuffer,
      });
      await fs.promises.mkdir(looseVolDirPath, {recursive: true});
      await fs.promises.writeFile(path.join(looseVolDirPath, '000.png'), onePixelPngBuffer);
      await fs.promises.writeFile(path.join(looseVolDirPath, '001.png'), onePixelPngBuffer);
      await fs.promises.writeFile(path.join(mixedSeriesPath, 'metadata.json'), '{"title":"MixedSeries"}');

      const looseMangaShelf = createShelf({
        bookType: 'Manga',
        name: `Loose Manga ${Date.now()}`,
        uploadsPath: './loose-manga-root',
        watchedPath: '',
      });
      const looseScanResult = await scanShelf(looseMangaShelf);
      assert.equal(looseScanResult.scannedFileCount, 2);
      assert.equal(looseScanResult.importedBookCount, 2);
      assert.deepEqual(looseScanResult.errors, []);

      const looseMangaBooks = listBooksByShelfId(looseMangaShelf.id)
        .sort((left, right) => left.title.localeCompare(right.title));
      assert.equal(looseMangaBooks.length, 2);
      assert.deepEqual(
        looseMangaBooks.map((book) => book.title),
        ['[Author] MixedSeries Vol.01', '[Author] MixedSeries Vol.02'],
      );

      const looseMangaFiles = listBookFilesByShelfId(looseMangaShelf.id);
      assert.equal(looseMangaFiles.length, 2);
      const looseVolumeFile = looseMangaFiles.find((file) => file.fileName === '[Author] MixedSeries Vol.02');
      assert.ok(looseVolumeFile);
      assert.equal(looseVolumeFile.pageCount, 2);
      const looseVol2Book = looseMangaBooks.find((book) => book.id === looseVolumeFile.bookId)!;

      const secondLooseScan = await scanShelf(looseMangaShelf);
      assert.equal(secondLooseScan.unchangedFileCount, 2);
      assert.equal(secondLooseScan.updatedFileCount, 0);

      const readerPayload = await getMangaReaderBook(looseVol2Book.id, looseVolumeFile.id, 'original', 'rightToLeft');
      assert.ok(readerPayload);
      assert.equal(readerPayload.selectedVolumeTitle, '[Author] MixedSeries Vol.02');
      assert.equal(readerPayload.pages.length, 2);
      assert.equal(readerPayload.volumes.length, 1);

      const renderedPage = await getMangaReaderPage(looseVol2Book.id, looseVolumeFile.id, 0, 'original', 'rightToLeft');
      assert.ok(renderedPage.buffer.length > 0);
      assert.equal(renderedPage.contentType, 'image/webp');

      const volumeDownload = getMangaVolumeDownload(looseVol2Book.id, looseVolumeFile.id);
      assert.equal(volumeDownload.isDirectory, true);
      assert.equal(volumeDownload.archiveFileName, '[Author] MixedSeries Vol.02.cbz');

      const {saveReadingProgress} = await import('../library/readingProgressService.js');
      const {getCurrentReadingProgress} = await import('../library/readingProgressQueryService.js');
      const position = saveReadingProgress({
        bookId: readerPayload.bookId,
        chapterId: looseVolumeFile.id,
        chapterTitle: readerPayload.selectedVolumeTitle,
        contentRevision: readerPayload.contentRevision,
        chapterProgress: 0.5,
        bookProgress: 0.5,
        paragraphIndex: 1,
        paragraphOffsetPx: 0,
        expectedUpdatedAt: null,
      }).progress;
      const currentPosition = () => getCurrentReadingProgress(readerPayload.bookId);

      await scanShelf(looseMangaShelf);
      assert.deepEqual(currentPosition(), position);
      const later = new Date(Date.now() + 2000);
      await fs.promises.utimes(looseVolDirPath, later, later);
      await scanShelf(looseMangaShelf);
      assert.deepEqual(currentPosition(), position);

      const addedPath = path.join(mixedSeriesPath, '[Author] MixedSeries Vol.03.zip');
      await writeMangaArchive(addedPath, {'003.png': onePixelPngBuffer});
      await scanShelf(looseMangaShelf);
      assert.equal(currentPosition()?.bookProgress, 0.5);
      assert.equal(currentPosition()?.paragraphIndex, 1);
      assert.equal(listSeriesBooks(looseVol2Book.id).length, 3);
      const restored = await getMangaReaderBook(readerPayload.bookId, undefined, 'single');
      assert.equal(restored?.selectedVolumeId, looseVolumeFile.id);
      assert.deepEqual(restored?.volumes.map((volume) => volume.pageCount), [2]);

      await fs.promises.unlink(addedPath);
      await scanShelf(looseMangaShelf);
      assert.equal(currentPosition()?.bookProgress, 0.5);
      await fs.promises.unlink(path.join(mixedSeriesPath, '[Author] MixedSeries Vol.01.cbz'));
      await scanShelf(looseMangaShelf);
      const single = getShelfCatalogPage(looseMangaShelf.id, 0, 20);
      assert.equal(single?.collections.length, 0);
      assert.equal(single?.books.items[0].id, looseVol2Book.id);
      assert.equal(currentPosition()?.chapterId, looseVolumeFile.id);
      assert.equal(currentPosition()?.updatedAt, position.updatedAt);

      await fs.promises.writeFile(path.join(looseVolDirPath, 'added.png'), onePixelPngBuffer);
      await scanShelf(looseMangaShelf);
      assert.equal(currentPosition(), null);
      const replaced = await getMangaReaderBook(readerPayload.bookId, looseVolumeFile.id);
      assert.ok(replaced);
      saveReadingProgress({...position, contentRevision: replaced.contentRevision, expectedUpdatedAt: null});
      assert.equal(currentPosition()?.paragraphIndex, 1);
    } finally {
      process.chdir(originalCwd);
    }
  });
});

async function withTempDirectory(callback: (tempDirectoryPath: string) => Promise<void>) {
  const tempDirectoryPath = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'koyomi-scan-test-'));

  try {
    await callback(tempDirectoryPath);
  } finally {
    await fs.promises.rm(tempDirectoryPath, {force: true, recursive: true});
  }
}

async function writeEpub(
  epubPath: string,
  input: {
    opfPath: string;
    opf: string;
  },
) {
  const zip = new JSZip();

  zip.file(
    'META-INF/container.xml',
    `
      <container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
        <rootfiles>
          <rootfile full-path="${input.opfPath}" media-type="application/oebps-package+xml"/>
        </rootfiles>
      </container>
    `,
  );
  zip.file(input.opfPath, input.opf);

  await fs.promises.writeFile(epubPath, await zip.generateAsync({type: 'nodebuffer'}));
}

async function writeMangaArchive(mangaPath: string, entries: Record<string, Buffer>) {
  const zip = new JSZip();

  for (const [entryPath, content] of Object.entries(entries)) {
    zip.file(entryPath, content);
  }

  await fs.promises.mkdir(path.dirname(mangaPath), {recursive: true});
  await fs.promises.writeFile(mangaPath, await zip.generateAsync({type: 'nodebuffer'}));
}

const onePixelPngBuffer = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p9sAAAAASUVORK5CYII=',
  'base64',
);
