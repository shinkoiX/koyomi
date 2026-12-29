import assert from 'node:assert/strict';
import {execFile} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {promisify} from 'node:util';

import JSZip from 'jszip';
import * as mupdf from 'mupdf';
import sharp from 'sharp';

const execFileAsync = promisify(execFile);

test('scans and renders RAR, CBR, 7Z, CB7, EPUB, and PDF manga formats', async () => {
  await withTempDirectory(async (tempDirectoryPath) => {
    const originalCwd = process.cwd();

    try {
      process.chdir(tempDirectoryPath);

      const {listBooksByShelfId} = await import('../books/bookRepository.js');
      const {database} = await import('../database.js');
      const {createShelf} = await import('../library/shelfRepository.js');
      const {scanShelf} = await import('../scanning/shelfScanner.js');
      const {saveReadingProgress} = await import('../library/readingProgressService.js');
      const {getCurrentReadingProgress} = await import('../library/readingProgressQueryService.js');
      const {getMangaReaderBook, getMangaReaderPage} = await import('./mangaReaderService.js');
      const {clearMangaSourceCache, detectMangaFormat} = await import('./mangaSourceLoader.js');
      const {resolveSevenZipBinary} = await import('./sources/sevenZipMangaSource.js');

      const uploadsDirectoryPath = path.join(tempDirectoryPath, 'manga-uploads');
      await fs.promises.mkdir(uploadsDirectoryPath, {recursive: true});

      const redPortraitPng = await createSolidPng(120, 180, {b: 30, g: 30, r: 220});
      const bluePortraitPng = await createSolidPng(120, 180, {b: 220, g: 60, r: 30});
      const greenWidePng = await createSolidPng(300, 180, {b: 60, g: 200, r: 40});

      const rarPath = path.join(uploadsDirectoryPath, 'RarManga.rar');
      await fs.promises.writeFile(
        rarPath,
        createStoredRar5Archive([
          {data: redPortraitPng, name: '001.png'},
          {data: bluePortraitPng, name: '002.png'},
        ]),
      );

      const disguisedCbzPath = path.join(uploadsDirectoryPath, 'DisguisedRar.cbz');
      await fs.promises.writeFile(
        disguisedCbzPath,
        createStoredRar5Archive([
          {data: bluePortraitPng, name: '001.png'},
          {data: redPortraitPng, name: '002.png'},
        ]),
      );
      assert.equal(await detectMangaFormat(disguisedCbzPath), 'rar');

      const sevenZipPath = path.join(uploadsDirectoryPath, 'SevenZipManga.cb7');
      await createSevenZipArchive(await resolveSevenZipBinary(), sevenZipPath, {
        '001.png': redPortraitPng,
        '002.png': greenWidePng,
      });

      const epubMangaPath = path.join(uploadsDirectoryPath, 'EpubManga.epub');
      await writeFixedLayoutMangaEpub(epubMangaPath, {
        author: 'Manga Author',
        firstPageBuffer: redPortraitPng,
        secondPageBuffer: bluePortraitPng,
      });

      const pdfMangaPath = path.join(uploadsDirectoryPath, 'PdfManga.pdf');
      await writeTestMangaPdf(pdfMangaPath, [
        {height: 300, width: 200},
        {height: 300, width: 500},
      ]);

      const shelf = createShelf({
        bookType: 'Manga',
        name: `Multi Format Manga ${Date.now()}`,
        uploadsPath: './manga-uploads',
        watchedPath: '',
      });
      const scanResult = await scanShelf(shelf);
      const books = listBooksByShelfId(shelf.id);
      const booksByTitle = new Map(books.map((book) => [book.title, book]));

      assert.equal(scanResult.scannedFileCount, 5);
      assert.equal(scanResult.importedBookCount, 5);
      assert.deepEqual(scanResult.errors, []);

      for (const expectedTitle of ['RarManga', 'DisguisedRar', 'SevenZipManga', 'EpubManga', 'PdfManga']) {
        const book = booksByTitle.get(expectedTitle);
        assert.ok(book, `Expected book ${expectedTitle} to be imported`);
        assert.notEqual(book.cover, '');
        assert.notEqual(book.coverThumbnail, '');

        const payload = await getMangaReaderBook(book.id, undefined, 'original', 'rightToLeft');
        assert.ok(payload, `Expected reader payload for ${expectedTitle}`);
        assert.equal(payload.pages.length, 2);

        const page0 = await getMangaReaderPage(book.id, payload.selectedVolumeId, 0, 'original', 'rightToLeft');
        const page1 = await getMangaReaderPage(book.id, payload.selectedVolumeId, 1, 'original', 'rightToLeft');
        assertWebpBuffer(page0.buffer);
        assertWebpBuffer(page1.buffer);
        saveReadingProgress({
          bookId: book.id,
          contentRevision: payload.contentRevision,
          chapterId: payload.selectedVolumeId,
          chapterTitle: payload.selectedVolumeTitle,
          paragraphIndex: 1,
          paragraphOffsetPx: 0,
          chapterProgress: 1,
          bookProgress: 1,
          expectedUpdatedAt: null,
        });
      }

      await scanShelf(shelf);
      for (const book of books) {
        assert.equal(getCurrentReadingProgress(book.id)?.paragraphIndex, 1, book.title);
      }

      const epubBook = booksByTitle.get('EpubManga');
      assert.equal(epubBook?.author, 'Manga Author');

      const epubPayload = await getMangaReaderBook(epubBook!.id, undefined, 'original', 'rightToLeft');
      const epubFirstPage = await getMangaReaderPage(epubBook!.id, epubPayload!.selectedVolumeId, 0);
      const epubFirstStats = await sharp(epubFirstPage.buffer).stats();
      // Spine places red image (z-first.png) before blue image (a-second.png).
      assert.ok(epubFirstStats.channels[0].mean > epubFirstStats.channels[2].mean);

      const pdfBook = booksByTitle.get('PdfManga');
      const pdfSinglePayload = await getMangaReaderBook(pdfBook!.id, undefined, 'single', 'rightToLeft');
      // Page 0 is portrait (1 page), Page 1 is spread (split into 2 pages) => 3 display pages.
      assert.equal(pdfSinglePayload?.pages.length, 3);
      const pdfSplitPage = await getMangaReaderPage(
        pdfBook!.id,
        pdfSinglePayload!.selectedVolumeId,
        1,
        'single',
        'rightToLeft',
      );
      assertWebpBuffer(pdfSplitPage.buffer);

      const sevenZipBook = booksByTitle.get('SevenZipManga');
      const sevenZipSinglePayload = await getMangaReaderBook(sevenZipBook!.id, undefined, 'single', 'rightToLeft');
      assert.equal(sevenZipSinglePayload?.pages.length, 3);

      clearMangaSourceCache();
      database.close();
    } finally {
      process.chdir(originalCwd);
    }
  });
});

async function createSolidPng(width: number, height: number, color: {b: number; g: number; r: number}) {
  return sharp({
    create: {
      background: {...color, alpha: 1},
      channels: 4,
      height,
      width,
    },
  }).png().toBuffer();
}

function assertWebpBuffer(buffer: Buffer) {
  assert.equal(buffer.subarray(0, 4).toString('ascii'), 'RIFF');
  assert.equal(buffer.subarray(8, 12).toString('ascii'), 'WEBP');
}

async function createSevenZipArchive(binaryPath: string, targetPath: string, files: Record<string, Buffer>) {
  const stagingDirectory = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'koyomi-7z-stage-'));

  try {
    for (const [fileName, buffer] of Object.entries(files)) {
      const targetFile = path.join(stagingDirectory, fileName);
      await fs.promises.mkdir(path.dirname(targetFile), {recursive: true});
      await fs.promises.writeFile(targetFile, buffer);
    }

    await execFileAsync(binaryPath, ['a', '-t7z', '-y', targetPath, ...Object.keys(files)], {
      cwd: stagingDirectory,
    });
  } finally {
    await fs.promises.rm(stagingDirectory, {force: true, recursive: true});
  }
}

async function writeFixedLayoutMangaEpub(
  filePath: string,
  input: {author: string; firstPageBuffer: Buffer; secondPageBuffer: Buffer},
) {
  const zip = new JSZip();
  zip.file('META-INF/container.xml', `
    <container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
      <rootfiles>
        <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml" />
      </rootfiles>
    </container>
  `);
  zip.file('OEBPS/content.opf', `
    <package xmlns="http://www.idpf.org/2007/opf" xmlns:dc="http://purl.org/dc/elements/1.1/" version="3.0">
      <metadata>
        <dc:title>Fixed Layout Manga</dc:title>
        <dc:creator>${input.author}</dc:creator>
      </metadata>
      <manifest>
        <item id="p1" href="text/p1.xhtml" media-type="application/xhtml+xml" />
        <item id="p2" href="text/p2.xhtml" media-type="application/xhtml+xml" />
        <item id="img1" href="images/z-first.png" media-type="image/png" />
        <item id="img2" href="images/a-second.png" media-type="image/png" />
      </manifest>
      <spine>
        <itemref idref="p1" />
        <itemref idref="p2" />
      </spine>
    </package>
  `);
  zip.file('OEBPS/text/p1.xhtml', '<html><body><img src="../images/z-first.png" /></body></html>');
  zip.file('OEBPS/text/p2.xhtml', '<html><body><img src="../images/a-second.png" /></body></html>');
  zip.file('OEBPS/images/z-first.png', input.firstPageBuffer);
  zip.file('OEBPS/images/a-second.png', input.secondPageBuffer);

  await fs.promises.writeFile(filePath, await zip.generateAsync({type: 'nodebuffer'}));
}

async function writeTestMangaPdf(filePath: string, pageSizes: Array<{height: number; width: number}>) {
  const document = new mupdf.PDFDocument();

  try {
    document.setMetaData(mupdf.Document.META_INFO_TITLE, 'PDF Manga Sample');
    document.setMetaData(mupdf.Document.META_INFO_AUTHOR, 'PDF Author');

    for (const size of pageSizes) {
      const resources = document.newDictionary();
      const contents = `0.9 0.2 0.2 rg 0 0 ${size.width} ${size.height} re f`;
      const pageObject = document.addPage([0, 0, size.width, size.height], 0, resources, contents);
      document.insertPage(-1, pageObject);
    }

    const pdfBuffer = document.saveToBuffer('');
    await fs.promises.writeFile(filePath, Buffer.from(pdfBuffer.asUint8Array()));
    pdfBuffer.destroy();
  } finally {
    document.destroy();
  }
}

function createStoredRar5Archive(files: Array<{data: Buffer; name: string}>) {
  const signature = Buffer.from([0x52, 0x61, 0x72, 0x21, 0x1a, 0x07, 0x01, 0x00]);
  const mainHeader = wrapRar5Block(Buffer.concat([
    encodeVint(1),
    encodeVint(0),
    encodeVint(0),
  ]));
  const fileBlocks = files.map((file) => {
    const nameBytes = Buffer.from(file.name, 'utf8');
    const dataCrc = Buffer.alloc(4);
    dataCrc.writeUInt32LE(computeCrc32(file.data), 0);

    const headerBody = Buffer.concat([
      encodeVint(2),
      encodeVint(0x02),
      encodeVint(file.data.length),
      encodeVint(0x04),
      encodeVint(file.data.length),
      encodeVint(0),
      dataCrc,
      encodeVint(0),
      encodeVint(1),
      encodeVint(nameBytes.length),
      nameBytes,
    ]);

    return Buffer.concat([wrapRar5Block(headerBody), file.data]);
  });
  const endHeader = wrapRar5Block(Buffer.concat([
    encodeVint(5),
    encodeVint(0),
    encodeVint(0),
  ]));

  return Buffer.concat([signature, mainHeader, ...fileBlocks, endHeader]);
}

function wrapRar5Block(headerBody: Buffer) {
  const sizeAndBody = Buffer.concat([encodeVint(headerBody.length), headerBody]);
  const crcBuffer = Buffer.alloc(4);
  crcBuffer.writeUInt32LE(computeCrc32(sizeAndBody), 0);

  return Buffer.concat([crcBuffer, sizeAndBody]);
}

function encodeVint(value: number) {
  const bytes: number[] = [];
  let remaining = value;

  do {
    let byte = remaining & 0x7f;
    remaining = Math.floor(remaining / 128);

    if (remaining > 0) {
      byte |= 0x80;
    }

    bytes.push(byte);
  } while (remaining > 0);

  return Buffer.from(bytes);
}

const crc32Table = (() => {
  const table = new Uint32Array(256);

  for (let index = 0; index < 256; index += 1) {
    let value = index;

    for (let bit = 0; bit < 8; bit += 1) {
      value = (value & 1) ? (0xedb88320 ^ (value >>> 1)) : (value >>> 1);
    }

    table[index] = value >>> 0;
  }

  return table;
})();

function computeCrc32(buffer: Buffer) {
  let crc = 0xffffffff;

  for (const byte of buffer) {
    crc = crc32Table[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  }

  return (crc ^ 0xffffffff) >>> 0;
}

async function withTempDirectory(callback: (tempDirectoryPath: string) => Promise<void>) {
  const tempDirectoryPath = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'koyomi-manga-formats-'));

  try {
    await callback(tempDirectoryPath);
  } finally {
    await fs.promises.rm(tempDirectoryPath, {force: true, recursive: true});
  }
}
