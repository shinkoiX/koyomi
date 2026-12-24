import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

test('resolves the immediate available successor and its current position without mutating either book', async (t) => {
  const cwd = process.cwd();
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'series-reader-'));
  process.chdir(root);
  t.after(async () => {
    process.chdir(cwd);
    await fs.rm(root, {recursive: true, force: true});
  });
  const {database} = await import('../database.js');
  const {listBookFilesByShelfId, getBookContentRevision} = await import('../books/bookFileRepository.js');
  const {createShelf} = await import('../library/shelfRepository.js');
  const {getCurrentReadingProgress} = await import('../library/readingProgressQueryService.js');
  const {saveReadingProgress} = await import('../library/readingProgressService.js');
  const {scanShelf} = await import('../scanning/shelfScanner.js');
  const {getNextSeriesBook} = await import('./readerContinuation.js');
  const shelf = createShelf({name: 'Fiction', uploadsPath: './library', watchedPath: '', bookType: 'NovelPublished'});
  const other = createShelf({name: 'Other', uploadsPath: './elsewhere', watchedPath: '', bookType: 'NovelPublished'});
  for (const [folder, volumes] of [['library', [0, 0.5, 3]], ['elsewhere', [0.25]]] as const) {
    await fs.mkdir(folder);
    for (const volume of volumes) {
      const file = `${folder}/Book ${volume}.txt`;
      await fs.writeFile(file, `Chapter 1\nStory ${volume}\nEnd`);
      await fs.writeFile(file + '.koyomi.json', JSON.stringify({
        version: 1, series: {key: 'one', name: 'Story', position: volume},
      }));
    }
  }
  await fs.writeFile('library/Alone.txt', 'Unrelated story.');
  for (const item of [shelf, other]) assert.deepEqual((await scanShelf(item)).errors, []);
  const files = listBookFilesByShelfId(shelf.id);
  const id = (name: string) => files.find((file) => file.fileName === name + '.txt')!.bookId;
  const first = id('Book 0');
  const next = id('Book 0.5');
  const last = id('Book 3');
  assert.equal(getNextSeriesBook(first)?.id, next);
  assert.equal(getNextSeriesBook(first)?.volume?.number, 0.5);
  assert.equal(getNextSeriesBook(first)?.resumeChapterTitle, undefined);
  assert.equal(getNextSeriesBook(next)?.id, last);
  assert.equal(getNextSeriesBook(last), null);
  assert.equal(getNextSeriesBook(id('Alone')), null);
  assert.equal(getNextSeriesBook('missing'), null);

  const position = {
    bookId: next, chapterId: 'txt-chapter-1', contentRevision: getBookContentRevision(next),
    chapterTitle: 'Chapter 1', paragraphIndex: 1, paragraphOffsetPx: 0,
    chapterProgress: 0.5, bookProgress: 0.5,
  };
  saveReadingProgress(position);
  const before = getCurrentReadingProgress(next);
  assert.equal(getNextSeriesBook(first)?.resumeChapterTitle, 'Chapter 1');
  await fs.writeFile('library/Book 0.5.txt.koyomi.json', JSON.stringify({
    version: 1, series: {key: 'one', name: 'Story', position: 0.5},
    chapters: [{title: 'Opening', start: {line: 1}}, {title: 'Interlude', start: {line: 2}}],
  }));
  assert.deepEqual((await scanShelf(shelf)).errors, []);
  assert.equal(getNextSeriesBook(first)?.resumeChapterTitle, 'Interlude');
  assert.deepEqual(getNextSeriesBook(first)?.progress, before);
  assert.equal(getCurrentReadingProgress(first), null);
  assert.deepEqual(getCurrentReadingProgress(next), before);
  saveReadingProgress({...position, chapterProgress: 1, bookProgress: 1});
  assert.equal(getNextSeriesBook(first)?.isCompleted, true);
  assert.equal(getNextSeriesBook(first)?.resumeChapterTitle, undefined);
  await fs.unlink('library/Book 0.5.txt');
  await scanShelf(shelf);
  assert.equal(getNextSeriesBook(first)?.id, last);
  assert.equal(getNextSeriesBook(next), null);
  database.close();
});
