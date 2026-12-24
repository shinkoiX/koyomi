import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

test('scans a durable chapter index without rendering a novel or changing reading positions', async (t) => {
  const previous = process.cwd();
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'novel-chapters-'));
  process.chdir(root);
  t.after(async () => {
    process.chdir(previous);
    await fs.rm(root, {force: true, recursive: true});
  });

  const {database} = await import('../database.js');
  const {getActiveBookFileByBookId, getBookContentRevision} = await import('../books/bookFileRepository.js');
  const {listBooksByShelfId} = await import('../books/bookRepository.js');
  const {createShelf} = await import('../library/shelfRepository.js');
  const {saveReadingProgress} = await import('../library/readingProgressService.js');
  const {getCurrentReadingProgress} = await import('../library/readingProgressQueryService.js');
  const {scanShelf} = await import('../scanning/shelfScanner.js');
  const {getNovelFormatAdapter} = await import('./novelFormatRegistry.js');
  const {readNovelChapterIndex, saveNovelChapterIndex} = await import('./novelChapterIndexRepository.js');
  const {getBookChapters, getReaderBook, clearNovelReaderDocumentCache} = await import('./novelReaderService.js');

  const filename = 'fiction/Story.txt';
  const adapter = getNovelFormatAdapter(filename);
  const structure = t.mock.method(adapter, 'readChapterStructure');
  const render = t.mock.method(adapter, 'readDocument');
  const shelf = createShelf({bookType: 'NovelPublished', name: 'Fiction', uploadsPath: './fiction', watchedPath: ''});
  await fs.mkdir('fiction');
  const source = 'A short preface.\nChapter 1\nText only inside the book.\nChapter 2\nThe end.';
  await fs.writeFile(filename, source);
  const sidecar = filename + '.koyomi.json';
  await fs.writeFile(sidecar, JSON.stringify({
    version: 1, metadata: {title: 'First edition'}, chapters: [{title: 'Start', start: {line: 3}}],
  }));

  assert.deepEqual((await scanShelf(shelf)).errors, []);
  const [{id}] = listBooksByShelfId(shelf.id);
  const original = getActiveBookFileByBookId(id)!;
  const index = readNovelChapterIndex(original)!;
  assert.equal(index.chapters.length, 3);
  assert.doesNotMatch(JSON.stringify(index), /paragraphs|Text only inside|bookStylesheet/);
  assert.equal(structure.mock.callCount(), 1);
  assert.equal(render.mock.callCount(), 0);

  const revision = getBookContentRevision(id);
  saveReadingProgress({
    bookId: id, chapterId: 'txt-chapter-2', chapterTitle: 'Chapter 1', contentRevision: revision,
    paragraphIndex: 1, paragraphOffsetPx: 15, chapterProgress: 0.5, bookProgress: 0.4,
  });
  const saved = getCurrentReadingProgress(id);
  assert.ok(saved);
  assert.deepEqual((await scanShelf(shelf)).errors, []);
  clearNovelReaderDocumentCache();
  await fs.rename(filename, filename + '.offline');
  const detail = await getBookChapters(id);
  assert.equal(detail?.chapters[0].title, 'First edition');
  assert.deepEqual(detail?.navigation, [{title: 'Start', chapterId: 'txt-chapter-2', index: 1}]);
  assert.equal(structure.mock.callCount(), 1);
  assert.equal(render.mock.callCount(), 0);
  await fs.rename(filename + '.offline', filename);

  await fs.writeFile(sidecar, JSON.stringify({version: 1, metadata: {title: 'Renamed'}}));
  assert.deepEqual((await scanShelf(shelf)).errors, []);
  const renamed = await getBookChapters(id);
  assert.equal(renamed?.navigation, undefined);
  assert.equal(renamed?.chapters[0].title, 'Renamed');
  assert.equal(structure.mock.callCount(), 1);
  assert.equal(getBookContentRevision(id), revision);
  assert.deepEqual(getCurrentReadingProgress(id), saved);

  // An existing library can be opened before its next scan.
  database.prepare('DELETE FROM novel_chapter_indexes WHERE file_id = ?').run(original.id);
  const concurrent = await Promise.all([getBookChapters(id), getBookChapters(id)]);
  assert.deepEqual(concurrent, [renamed, renamed]);
  assert.equal(structure.mock.callCount(), 2);
  assert.equal(render.mock.callCount(), 0);
  assert.deepEqual(readNovelChapterIndex(original), index);

  const reader = await getReaderBook(id, 'txt-chapter-2');
  assert.equal(render.mock.callCount(), 1);
  assert.deepEqual(reader?.chapters, renamed?.chapters);
  assert.match(reader!.chapterParagraphs[1], /Text only inside/);
  assert.deepEqual(getCurrentReadingProgress(id), saved);

  await fs.writeFile(filename, source + '\nChapter 3\nAnother chapter.');
  assert.deepEqual((await scanShelf(shelf)).errors, []);
  const changed = getActiveBookFileByBookId(id)!;
  assert.notEqual(changed.contentFingerprint, original.contentFingerprint);
  assert.equal(readNovelChapterIndex(changed)?.chapters.length, 4);
  saveNovelChapterIndex(original, index);
  assert.equal(readNovelChapterIndex(original), undefined);
  assert.equal((await getBookChapters(id))?.chapters[3].title, 'Chapter 3');
  database.close();
});
