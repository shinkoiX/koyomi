import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import JSZip from 'jszip';

import {database} from '../database.js';
import {createBook} from '../books/bookRepository.js';
import {createBookFile, getBookContentRevision} from '../books/bookFileRepository.js';
import {upsertReadingProgress} from '../library/readingProgressRepository.js';
import {createShelf, deleteShelf} from '../library/shelfRepository.js';
import {saveCompanion} from '../metadata/navigationRepository.js';
import {getReaderBootstrap} from './readerBootstrapService.js';

async function writeSampleEpub(filePath: string, title: string) {
  const zip = new JSZip();
  zip.file('META-INF/container.xml', `<?xml version="1.0"?>
    <container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
      <rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles>
    </container>`);
  zip.file('OEBPS/content.opf', `<?xml version="1.0" encoding="utf-8"?>
    <package xmlns="http://www.idpf.org/2007/opf" version="3.0">
      <metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${title}</dc:title></metadata>
      <manifest>
        <item id="ch1" href="ch1.xhtml" media-type="application/xhtml+xml"/>
        <item id="ch2" href="ch2.xhtml" media-type="application/xhtml+xml"/>
      </manifest>
      <spine><itemref idref="ch1"/><itemref idref="ch2"/></spine>
    </package>`);
  zip.file('OEBPS/ch1.xhtml', `<html xmlns="http://www.w3.org/1999/xhtml"><body><h1>Ch 1</h1><p>First chapter body.</p></body></html>`);
  zip.file('OEBPS/ch2.xhtml', `<html xmlns="http://www.w3.org/1999/xhtml"><body><h1>Ch 2</h1><p>Second chapter body.</p></body></html>`);
  fs.writeFileSync(filePath, await zip.generateAsync({type: 'nodebuffer'}));
}

test('getReaderBootstrap resolves same-series target volume and returns target chapter in one call', async (t) => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'koyomi-bootstrap-'));
  const shelf = createShelf({
    bookType: 'NovelPublished',
    name: `Bootstrap Test ${Date.now()}`,
    uploadsPath: path.join(tempDir, 'uploads'),
    watchedPath: path.join(tempDir, 'watched'),
  });
  fs.mkdirSync(shelf.watchedPath, {recursive: true});

  t.after(() => {
    deleteShelf(shelf.id);
    fs.rmSync(tempDir, {force: true, recursive: true});
  });

  const epub1 = path.join(shelf.watchedPath, 'n1.epub');
  const epub2 = path.join(shelf.watchedPath, 'n2.epub');
  await writeSampleEpub(epub1, 'Bootstrap Novel 1');
  await writeSampleEpub(epub2, 'Bootstrap Novel 2');

  const fp1 = `boot-n1-${Date.now()}`;
  const fp2 = `boot-n2-${Date.now()}`;
  const stat1 = fs.statSync(epub1);
  const stat2 = fs.statSync(epub2);

  const book1 = createBook({
    author: 'Author', contentFingerprint: fp1, cover: '', coverThumbnail: '',
    description: '', isbn: '', language: 'en', publishedAt: '', publisher: '',
    serialStartedAt: '', serialUpdatedAt: '', serialUrl: '', shelfId: shelf.id,
    subjects: [], title: 'Bootstrap Novel 1',
  });
  createBookFile({
    bookId: book1.id, contentFingerprint: fp1, fileMtime: stat1.mtimeMs, fileName: 'n1.epub',
    fileSize: stat1.size, lastScannedAt: new Date().toISOString(), pageCount: 2,
    shelfId: shelf.id, sourceType: 'watch', storedPath: epub1,
  });
  saveCompanion(book1.id, undefined, {key: 'boot-series', name: 'Bootstrap Novel', position: 1});

  const book2 = createBook({
    author: 'Author', contentFingerprint: fp2, cover: '', coverThumbnail: '',
    description: '', isbn: '', language: 'en', publishedAt: '', publisher: '',
    serialStartedAt: '', serialUpdatedAt: '', serialUrl: '', shelfId: shelf.id,
    subjects: [], title: 'Bootstrap Novel 2',
  });
  createBookFile({
    bookId: book2.id, contentFingerprint: fp2, fileMtime: stat2.mtimeMs, fileName: 'n2.epub',
    fileSize: stat2.size, lastScannedAt: new Date().toISOString(), pageCount: 2,
    shelfId: shelf.id, sourceType: 'watch', storedPath: epub2,
  });
  saveCompanion(book2.id, undefined, {key: 'boot-series', name: 'Bootstrap Novel', position: 2});

  upsertReadingProgress({
    bookId: book2.id,
    bookProgress: 0.75,
    chapterId: 'ch2',
    chapterProgress: 0.5,
    chapterTitle: 'Ch 2',
    contentRevision: getBookContentRevision(book2.id),
    paragraphIndex: 1,
    paragraphOffsetPx: 0,
  });
  database.prepare('UPDATE reading_progress SET updated_at = ? WHERE book_id = ?')
    .run('2026-12-30T11:30:00.000Z', book2.id);

  const bootstrap = await getReaderBootstrap(book1.id, {resolveSeries: true});
  assert.ok(bootstrap);
  assert.equal(bootstrap.requestedBookId, book1.id);
  assert.equal(bootstrap.targetBookId, book2.id);
  assert.equal(bootstrap.changed, true);
  assert.equal(bootstrap.appearance.bookType, 'novel');
  assert.equal('selectedChapterId' in bootstrap.reader ? bootstrap.reader.selectedChapterId : null, 'ch2');
  assert.equal(bootstrap.progress?.chapterId, 'ch2');
});
