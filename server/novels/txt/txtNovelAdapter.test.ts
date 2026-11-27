import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import iconv from 'iconv-lite';

import {extractTxtMetadataHints, splitTxtIntoChapters} from './txtChapterSplitter.js';
import {decodeTextBuffer} from './txtEncoding.js';

test('decodes UTF-8, UTF-16LE, GB18030, and Shift_JIS text buffers', () => {
  const chineseText = '书名：星海物语\n作者：林风\n\n第一章 启程\n这是第一段中文内容。';
  const japaneseText = 'プロローグ\nこれは日本語の小説テキストです。';

  assert.equal(decodeTextBuffer(Buffer.from(chineseText, 'utf8')), chineseText);
  assert.equal(
    decodeTextBuffer(Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from(chineseText, 'utf8')])),
    chineseText,
  );
  assert.equal(
    decodeTextBuffer(Buffer.concat([Buffer.from([0xff, 0xfe]), iconv.encode(chineseText, 'utf16-le')])),
    chineseText,
  );
  assert.equal(decodeTextBuffer(iconv.encode(chineseText.repeat(20), 'gb18030')), chineseText.repeat(20));
  assert.equal(decodeTextBuffer(iconv.encode(japaneseText.repeat(20), 'shift_jis')), japaneseText.repeat(20));
});

test('extracts metadata hints and splits TXT into chapters including oversized fallback chunks', () => {
  const sampleText = [
    '书名：《银河铁道之夜》',
    '作者：宫泽贤治',
    '',
    '第一章 午后的教室',
    '乔班尼坐在靠窗的座位上。',
    '窗外吹来微风。',
    '',
    '第二章 活字印刷所',
    '下课后他跑去印刷所打工。',
  ].join('\n');

  assert.deepEqual(extractTxtMetadataHints(sampleText, 'fallback'), {
    author: '宫泽贤治',
    title: '银河铁道之夜',
  });

  const chapters = splitTxtIntoChapters(sampleText, '银河铁道之夜');

  assert.equal(chapters.length, 3);
  assert.equal(chapters[1].title, '第一章 午后的教室');
  assert.match(chapters[1].paragraphs[0], /reader-heading-source/);
  assert.equal(chapters[1].paragraphs[1], '乔班尼坐在靠窗的座位上。');
  assert.equal(chapters[2].title, '第二章 活字印刷所');

  const longParagraph = '这是一段很长的纯文本段落。'.repeat(200);
  const longText = Array.from({length: 20}, () => longParagraph).join('\n');
  const chunkedChapters = splitTxtIntoChapters(longText, 'Long Novel');

  assert.ok(chunkedChapters.length >= 2);
  assert.match(chunkedChapters[0].title, /^Long Novel \(1\/\d+\)$/);
});

test('scans and reads TXT novels end-to-end through shelfScanner and novelReaderService', async () => {
  await withTempDirectory(async (tempDirectoryPath) => {
    const originalCwd = process.cwd();

    try {
      process.chdir(tempDirectoryPath);

      const {listBooksByShelfId} = await import('../../books/bookRepository.js');
      const {database} = await import('../../database.js');
      const {createShelf} = await import('../../library/shelfRepository.js');
      const {scanShelf} = await import('../../scanning/shelfScanner.js');
      const {getBookChapters, getReaderBook} = await import('../novelReaderService.js');

      const uploadsDirectoryPath = path.join(tempDirectoryPath, 'uploads');
      const txtPath = path.join(uploadsDirectoryPath, 'journey.txt');

      await fs.promises.mkdir(uploadsDirectoryPath, {recursive: true});
      await fs.promises.writeFile(
        txtPath,
        iconv.encode([
          '书名：旅途日记',
          '作者：无名氏',
          '',
          'Chapter 1 Departure',
          'The train left at dawn.',
          '',
          'Chapter 2 Arrival',
          'Snow covered the quiet station.',
        ].join('\n'), 'gb18030'),
      );

      const shelf = createShelf({
        bookType: 'NovelPublished',
        name: `TXT Shelf ${Date.now()}`,
        uploadsPath: './uploads',
        watchedPath: '',
      });
      const scanResult = await scanShelf(shelf);
      const books = listBooksByShelfId(shelf.id);

      assert.equal(scanResult.scannedFileCount, 1);
      assert.equal(scanResult.importedBookCount, 1);
      assert.deepEqual(scanResult.errors, []);
      assert.equal(books.length, 1);
      assert.equal(books[0].title, '旅途日记');
      assert.equal(books[0].author, '无名氏');

      const chaptersPayload = await getBookChapters(books[0].id);
      assert.equal(chaptersPayload?.chapters.length, 3);

      const chapter2Id = chaptersPayload?.chapters[2].id;
      const readerBook = await getReaderBook(books[0].id, chapter2Id);

      assert.equal(readerBook?.selectedChapterTitle, 'Chapter 2 Arrival');
      assert.ok(readerBook?.chapterParagraphs.some((paragraph) => paragraph.includes('Snow covered the quiet station.')));

      database.close();
    } finally {
      process.chdir(originalCwd);
    }
  });
});

async function withTempDirectory(callback: (tempDirectoryPath: string) => Promise<void>) {
  const tempDirectoryPath = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'koyomi-txt-test-'));

  try {
    await callback(tempDirectoryPath);
  } finally {
    await fs.promises.rm(tempDirectoryPath, {force: true, recursive: true});
  }
}
