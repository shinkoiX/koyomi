import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import sharp from 'sharp';

test('scans and reads MOBI and AZW3 novels with metadata, covers, chapters, and embedded resources', async () => {
  await withTempDirectory(async (tempDirectoryPath) => {
    const originalCwd = process.cwd();

    try {
      process.chdir(tempDirectoryPath);

      const {listBooksByShelfId} = await import('../../books/bookRepository.js');
      const {database} = await import('../../database.js');
      const {createShelf} = await import('../../library/shelfRepository.js');
      const {ReaderBookUnavailableError} = await import('../../readerErrors.js');
      const {scanShelf} = await import('../../scanning/shelfScanner.js');
      const {getBookChapters, getReaderBook, getReaderResource} = await import('../novelReaderService.js');
      const {openMobiOrKf8File} = await import('./mobiDocumentLoader.js');

      const uploadsDirectoryPath = path.join(tempDirectoryPath, 'novel-uploads');
      await fs.promises.mkdir(uploadsDirectoryPath, {recursive: true});

      const coverPng = await sharp({
        create: {
          background: {alpha: 1, b: 180, g: 90, r: 40},
          channels: 4,
          height: 160,
          width: 120,
        },
      }).png().toBuffer();

      const mobiPath = path.join(uploadsDirectoryPath, 'sample.mobi');
      await fs.promises.writeFile(
        mobiPath,
        createMinimalMobiBuffer({
          author: 'Mobi Author',
          html: [
            '<html><body>',
            '<h1>Chapter One</h1>',
            '<p>First paragraph in MOBI.</p>',
            '<img recindex="1" />',
            '<mbp:pagebreak/>',
            '<h1>Chapter Two</h1>',
            '<p>Second paragraph in MOBI.</p>',
            '</body></html>',
          ].join(''),
          imageBuffer: coverPng,
          isbn: '9784000000001',
          publisher: 'Test Press',
          title: 'Sample MOBI Book',
        }),
      );

      const azw3Path = path.join(uploadsDirectoryPath, 'sample.azw3');
      await fs.promises.writeFile(
        azw3Path,
        createMinimalMobiBuffer({
          author: 'AZW3 Author',
          html: '<html><body><h1>AZW3 Opening</h1><p>Content from AZW3 file.</p></body></html>',
          imageBuffer: coverPng,
          publisher: 'Kindle Press',
          title: 'Sample AZW3 Book',
        }),
      );

      const shelf = createShelf({
        bookType: 'NovelPublished',
        name: `MOBI Shelf ${Date.now()}`,
        uploadsPath: './novel-uploads',
        watchedPath: '',
      });
      const scanResult = await scanShelf(shelf);
      const books = listBooksByShelfId(shelf.id);
      const booksByTitle = new Map(books.map((book) => [book.title, book]));

      assert.equal(scanResult.scannedFileCount, 2);
      assert.equal(scanResult.importedBookCount, 2);
      assert.deepEqual(scanResult.errors, []);

      const mobiBook = booksByTitle.get('Sample MOBI Book');
      assert.ok(mobiBook);
      assert.equal(mobiBook.author, 'Mobi Author');
      assert.equal(mobiBook.publisher, 'Test Press');
      assert.equal(mobiBook.isbn, '9784000000001');
      assert.notEqual(mobiBook.cover, '');
      assert.notEqual(mobiBook.coverThumbnail, '');

      const mobiReader = await getReaderBook(mobiBook.id);
      assert.ok(mobiReader);
      assert.deepEqual((await getBookChapters(mobiBook.id))?.chapters, mobiReader.chapters);
      assert.equal(mobiReader.chapters.length, 2);
      assert.equal(mobiReader.chapters[0].title, 'Chapter One');
      assert.equal(mobiReader.chapters[1].title, 'Chapter Two');
      assert.ok(mobiReader.chapterParagraphs.some((paragraph) => paragraph.includes('First paragraph in MOBI.')));

      const imageParagraph = mobiReader.chapterParagraphs.find((paragraph) => paragraph.includes('/api/books/'));
      assert.ok(imageParagraph, 'Expected embedded image paragraph with reader resource URL');

      const resourcePathMatch = imageParagraph.match(/[?&]path=([^&"]+)/);
      assert.ok(resourcePathMatch?.[1]);
      const resourcePath = decodeURIComponent(resourcePathMatch[1]);
      const resource = await getReaderResource(mobiBook.id, resourcePath);
      assert.equal(resource.contentType, 'image/png');
      assert.ok(resource.buffer.length > 0);

      const mobiChapter2 = await getReaderBook(mobiBook.id, mobiReader.chapters[1].id);
      assert.ok(mobiChapter2?.chapterParagraphs.some((paragraph) => paragraph.includes('Second paragraph in MOBI.')));

      const azw3Book = booksByTitle.get('Sample AZW3 Book');
      assert.ok(azw3Book);
      assert.equal(azw3Book.author, 'AZW3 Author');
      const azw3Reader = await getReaderBook(azw3Book.id);
      assert.deepEqual((await getBookChapters(azw3Book.id))?.chapters, azw3Reader?.chapters);
      assert.ok(azw3Reader?.chapterParagraphs.some((paragraph) => paragraph.includes('Content from AZW3 file.')));

      const drmPath = path.join(tempDirectoryPath, 'drm.azw3');
      await fs.promises.writeFile(
        drmPath,
        createMinimalMobiBuffer({
          author: 'Locked Author',
          encryptionType: 2,
          html: '<html><body><p>Encrypted</p></body></html>',
          imageBuffer: coverPng,
          title: 'Encrypted Book',
        }),
      );
      await assert.rejects(
        () => openMobiOrKf8File(drmPath, path.join(tempDirectoryPath, 'drm-res')),
        ReaderBookUnavailableError,
      );

      database.close();
    } finally {
      process.chdir(originalCwd);
    }
  });
});

function createMinimalMobiBuffer(input: {
  author: string;
  encryptionType?: number;
  html: string;
  imageBuffer: Buffer;
  isbn?: string;
  publisher?: string;
  title: string;
}) {
  const htmlBuffer = Buffer.from(input.html, 'utf8');
  const titleBuffer = Buffer.from(input.title, 'utf8');
  const exthRecords: Array<{payload: Buffer; type: number}> = [
    {payload: Buffer.from(input.author, 'utf8'), type: 100},
    {payload: titleBuffer, type: 503},
    {payload: createUint32Buffer(0), type: 201},
  ];

  if (input.publisher) {
    exthRecords.push({payload: Buffer.from(input.publisher, 'utf8'), type: 101});
  }

  if (input.isbn) {
    exthRecords.push({payload: Buffer.from(input.isbn, 'utf8'), type: 104});
  }

  const exthBody = Buffer.concat(exthRecords.map((record) => {
    const header = Buffer.alloc(8);
    header.writeUInt32BE(record.type, 0);
    header.writeUInt32BE(8 + record.payload.length, 4);
    return Buffer.concat([header, record.payload]);
  }));
  const exthUnpaddedLength = 12 + exthBody.length;
  const exthPaddingLength = (4 - (exthUnpaddedLength % 4)) % 4;
  const exthHeader = Buffer.alloc(12);
  exthHeader.write('EXTH', 0, 'ascii');
  exthHeader.writeUInt32BE(exthUnpaddedLength + exthPaddingLength, 4);
  exthHeader.writeUInt32BE(exthRecords.length, 8);
  const exthBuffer = Buffer.concat([exthHeader, exthBody, Buffer.alloc(exthPaddingLength)]);

  const palmDocHeader = Buffer.alloc(16);
  palmDocHeader.writeUInt16BE(1, 0); // no compression
  palmDocHeader.writeUInt32BE(htmlBuffer.length, 4);
  palmDocHeader.writeUInt16BE(1, 8); // 1 text record
  palmDocHeader.writeUInt16BE(4096, 10);
  palmDocHeader.writeUInt16BE(input.encryptionType ?? 0, 12);

  const mobiHeaderLength = 232;
  const fullNameOffset = palmDocHeader.length + mobiHeaderLength + exthBuffer.length;
  const mobiHeader = Buffer.alloc(mobiHeaderLength);
  mobiHeader.write('MOBI', 0, 'ascii');
  mobiHeader.writeUInt32BE(mobiHeaderLength, 4);
  mobiHeader.writeUInt32BE(2, 8); // Mobipocket book
  mobiHeader.writeUInt32BE(65001, 12); // UTF-8
  mobiHeader.writeUInt32BE(1, 16); // uid
  mobiHeader.writeUInt32BE(6, 20); // MOBI version 6
  mobiHeader.writeUInt32BE(2, 64); // firstNonBookIndex (offset 80 in record 0)
  mobiHeader.writeUInt32BE(fullNameOffset, 68); // fullNameOffset (offset 84)
  mobiHeader.writeUInt32BE(titleBuffer.length, 72); // fullNameLength (offset 88)
  mobiHeader.writeUInt32BE(0x0409, 76); // locale (offset 92)
  mobiHeader.writeUInt32BE(2, 92); // firstImageIndex / resourceStart (offset 108)
  mobiHeader.writeUInt32BE(0x40, 112); // exthFlag (offset 128)
  mobiHeader.writeUInt32BE(0, 224); // trailingFlags (offset 240)
  mobiHeader.writeUInt32BE(0xffffffff, 228); // indx (offset 244)

  const record0 = Buffer.concat([palmDocHeader, mobiHeader, exthBuffer, titleBuffer, Buffer.alloc(2)]);
  const records = [record0, htmlBuffer, input.imageBuffer];

  const pdbHeader = Buffer.alloc(78);
  pdbHeader.write(input.title.slice(0, 31), 0, 'ascii');
  pdbHeader.write('BOOK', 60, 'ascii');
  pdbHeader.write('MOBI', 64, 'ascii');
  pdbHeader.writeUInt16BE(records.length, 76);

  const recordListLength = records.length * 8;
  let currentOffset = pdbHeader.length + recordListLength + 2;
  const recordInfoBuffers = records.map((record, index) => {
    const entry = Buffer.alloc(8);
    entry.writeUInt32BE(currentOffset, 0);
    entry.writeUInt32BE(index, 4);
    currentOffset += record.length;
    return entry;
  });

  return Buffer.concat([pdbHeader, ...recordInfoBuffers, Buffer.alloc(2), ...records]);
}

function createUint32Buffer(value: number) {
  const buffer = Buffer.alloc(4);
  buffer.writeUInt32BE(value, 0);
  return buffer;
}

async function withTempDirectory(callback: (tempDirectoryPath: string) => Promise<void>) {
  const tempDirectoryPath = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'koyomi-mobi-test-'));

  try {
    await callback(tempDirectoryPath);
  } finally {
    await fs.promises.rm(tempDirectoryPath, {force: true, recursive: true});
  }
}
