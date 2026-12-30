import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import JSZip from 'jszip';
import sharp from 'sharp';

test('reversible series and chapter navigation does not replace saved content positions', async () => {
  const previous = process.cwd();
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'reader-navigation-'));
  try {
    process.chdir(root);
    const {createShelf} = await import('../library/shelfRepository.js');
    const {scanShelf} = await import('./shelfScanner.js');
    const {getCatalogBookById, searchCatalogBooks} = await import('../books/catalogBookRepository.js');
    const {getBookContentRevision, listBookFilesByShelfId} = await import('../books/bookFileRepository.js');
    const {getMangaBookVolumes} = await import('../manga/mangaVolumeService.js');
    const {getMangaReaderBook} = await import('../manga/mangaReaderService.js');
    const {markBookCompleted} = await import('../library/completedBookRepository.js');
    const {getCurrentReadingProgress} = await import('../library/readingProgressQueryService.js');
    const {saveReadingProgress} = await import('../library/readingProgressService.js');
    const {listSeriesBooks} = await import('../metadata/navigationRepository.js');
    const {getReaderBook} = await import('../novels/novelReaderService.js');
    const {database} = await import('../database.js');
    const shelf = createShelf({name: 'Art', bookType: 'Manga', watchedPath: '', uploadsPath: './art'});
    const pixel = await sharp({create: {width: 32, height: 45, channels: 3, background: 'red'}}).png().toBuffer();
    await fs.mkdir('art/Series', {recursive: true});
    const archive = new JSZip();
    for (let i = 1; i <= 5; i++) archive.file(i + '.png', pixel);
    await fs.writeFile('art/Series/01.cbz', await archive.generateAsync({type: 'nodebuffer'}));
    await fs.writeFile('art/Series/02.epub', await sampleEpub(pixel));
    assert.deepEqual((await scanShelf(shelf)).errors, []);
    const mangaFiles = listBookFilesByShelfId(shelf.id).sort((a, b) => a.fileName.localeCompare(b.fileName));
    assert.equal(mangaFiles.length, 2);
    const [firstFile, secondFile] = mangaFiles;
    const firstBookId = firstFile.bookId;
    const secondBookId = secondFile.bookId;
    assert.notEqual(firstBookId, secondBookId);
    assert.deepEqual(listSeriesBooks(firstBookId).map((item) => item.id), [firstBookId, secondBookId]);
    const [first] = (await getMangaBookVolumes(firstBookId)).chapters;
    const [second] = (await getMangaBookVolumes(secondBookId)).chapters;
    assert.deepEqual(second.navigation?.map((item) => item.index), [1, 2]);
    const revision = getBookContentRevision(secondBookId);
    saveReadingProgress({
      bookId: secondBookId, chapterId: second.id, chapterTitle: second.title, contentRevision: revision,
      paragraphIndex: 2, paragraphOffsetPx: 0, chapterProgress: 0.5, bookProgress: 0.5,
    });
    const saved = getCurrentReadingProgress(secondBookId);
    assert.equal(saved?.paragraphIndex, 2);
    markBookCompleted(firstBookId);
    markBookCompleted(secondBookId);
    const group = 'art/Series/koyomi.json';
    const local = 'art/Series/02.epub.koyomi.json';
    await fs.writeFile(group, JSON.stringify({
      version: 1, metadata: {title: 'Lighthouse', author: 'Artist', subjects: ['Travel']},
      volumes: [{file: '01.cbz', title: 'First', chapters: [{title: 'Pier', start: {page: 3}}]}],
    }));
    await fs.writeFile(local, JSON.stringify({
      version: 1, chapters: [{title: 'Second', start: {href: 'Text/a.xhtml#two'}}],
    }));
    assert.deepEqual((await scanShelf(shelf)).errors, []);
    const [updatedFirst] = (await getMangaBookVolumes(firstBookId)).chapters;
    const [updatedSecond] = (await getMangaBookVolumes(secondBookId)).chapters;
    assert.equal(updatedFirst.id, first.id);
    assert.equal(updatedFirst.title, 'First');
    assert.equal(updatedFirst.navigation?.[0].index, 2);
    assert.equal(updatedSecond.navigation?.[0].index, 2);
    assert.equal(updatedFirst.isCompleted, true);
    assert.equal(updatedSecond.isCompleted, true);
    assert.equal(getCatalogBookById(firstBookId)?.author, 'Artist');
    assert.equal(getCatalogBookById(firstBookId)?.title, 'First');
    assert.equal(getCatalogBookById(secondBookId)?.author, 'Artist');
    assert.equal(listSeriesBooks(firstBookId)[0].volume?.title, 'Lighthouse');
    assert.equal(searchCatalogBooks('First', 5)[0].id, firstBookId);
    const mangaPayload = await getMangaReaderBook(secondBookId);
    assert.equal(mangaPayload?.selectedVolumeId, second.id);
    assert.deepEqual(mangaPayload?.series?.map((book) => book.id), [firstBookId, secondBookId]);
    await fs.writeFile(local, '{"version":1,"chapters":[{"title":"Bad","start":{"page":200}}]}');
    assert.equal((await scanShelf(shelf)).errors.length, 1);
    assert.equal((await getMangaBookVolumes(secondBookId)).chapters[0].navigation?.[0].title, 'Second');
    await fs.unlink(local);
    await fs.unlink(group);
    await scanShelf(shelf);
    assert.equal(getCatalogBookById(firstBookId)?.title, '01');
    assert.equal(listSeriesBooks(firstBookId)[0].volume?.title, 'Series');
    assert.equal((await getMangaBookVolumes(secondBookId)).chapters[0].navigation?.length, 2);
    assert.equal(getBookContentRevision(secondBookId), revision);
    assert.deepEqual(getCurrentReadingProgress(secondBookId), saved);

    await fs.mkdir('novels');
    const novels = createShelf({name: 'Fiction', bookType: 'NovelWeb', watchedPath: '', uploadsPath: './novels'});
    for (const i of [3, 2, 1]) {
      const name = 'novels/Story' + i + '.txt';
      await fs.writeFile(name, 'Chapter 1\r\n\r\nScene ' + i + '\r\nNext scene\r\nChapter 2\r\nEnd');
      await fs.writeFile(name + '.koyomi.json', JSON.stringify({
        version: 1, metadata: {title: 'Part ' + i}, series: {name: 'Story', key: 'story', position: i},
        chapters: [{title: 'New chapter', start: {line: 4}}],
      }));
    }
    assert.deepEqual((await scanShelf(novels)).errors, []);
    const novel = listBookFilesByShelfId(novels.id)[0];
    assert.deepEqual(listSeriesBooks(novel.bookId).map((b) => b.title), ['Part 1', 'Part 2', 'Part 3']);
    const payload = await getReaderBook(novel.bookId);
    assert.equal(payload?.navigation?.[0].index, 2);
    assert.equal(payload?.navigation?.[0].chapterId, 'txt-chapter-1');
    assert.equal(payload?.chapters.length, 2);
    assert.deepEqual(payload?.series?.map((book) => book.title), ['Part 1', 'Part 2', 'Part 3']);
    const textRevision = getBookContentRevision(novel.bookId);
    saveReadingProgress({
      bookId: novel.bookId, chapterId: 'txt-chapter-1', chapterTitle: 'Chapter 1',
      contentRevision: textRevision, paragraphIndex: 2, paragraphOffsetPx: 15, chapterProgress: 0.7, bookProgress: 0.35,
    });
    const textProgress = getCurrentReadingProgress(novel.bookId);
    const pathToNovel = 'novels/' + novel.fileName;
    await fs.unlink(pathToNovel + '.koyomi.json');
    const touched = new Date(novel.fileMtime + 3000);
    await fs.utimes(pathToNovel, touched, touched);
    assert.deepEqual((await scanShelf(novels)).errors, []);
    assert.equal(getBookContentRevision(novel.bookId), textRevision);
    const restored = await getReaderBook(novel.bookId);
    assert.equal(restored?.navigation, undefined);
    assert.notEqual(restored?.title, payload?.title);
    assert.deepEqual(restored?.chapterParagraphs, payload?.chapterParagraphs);
    assert.deepEqual(getCurrentReadingProgress(novel.bookId), textProgress);
    await fs.mkdir('novels/Shelf');
    await fs.writeFile('novels/Shelf/Plain.txt', 'One paragraph.\n\nNext paragraph.');
    await fs.writeFile('novels/Shelf/koyomi.json', JSON.stringify({
      version: 1, series: {key: 'story', name: 'Story'},
    }));
    await scanShelf(novels);
    const plain = listBookFilesByShelfId(novels.id).find((item) => item.fileName === 'Plain.txt')!;
    const {getBookChapters} = await import('../novels/novelReaderService.js');
    assert.deepEqual((await getBookChapters(plain.bookId))?.navigation, []);
    const plainReader = await getReaderBook(plain.bookId);
    assert.equal(plainReader?.chapterParagraphs.length, 2);
    assert.deepEqual(plainReader?.navigation, []);
    assert.equal(plainReader?.series?.length, 3);
    assert.equal(listSeriesBooks(plain.bookId).length, 3);
    const {getBookById, updateBookFromScan} = await import('../books/bookRepository.js');
    await fs.mkdir('print/Garden', {recursive: true});
    const print = createShelf({name: 'Books', bookType: 'NovelPublished', watchedPath: '', uploadsPath: './print'});
    for (const number of [10, 3, 2, 1]) {
      await fs.writeFile('print/Garden/Garden ' + number + '.txt', 'Scene ' + number);
    }
    assert.deepEqual((await scanShelf(print)).errors, []);
    const third = listBookFilesByShelfId(print.id).find((item) => item.fileName === 'Garden 3.txt')!;
    const original = getBookById(third.bookId)!;
    const stamp = getBookContentRevision(third.bookId);
    updateBookFromScan(third.bookId, {...original, author: 'Edited Author', description: 'Edited description'});
    const thirdPath = 'print/Garden/Garden 3.txt';
    const newDate = new Date(third.fileMtime + 5000);
    await fs.utimes(thirdPath, newDate, newDate);
    const rescan = await scanShelf(print);
    assert.equal(rescan.unchangedFileCount, 4);
    assert.equal(getBookById(third.bookId)?.author, 'Edited Author');
    assert.equal(getBookById(third.bookId)?.description, 'Edited description');
    assert.equal(getBookContentRevision(third.bookId), stamp);
    assert.deepEqual(listSeriesBooks(third.bookId).map((item) => item.position), [1, 2, 3, 10]);
    await fs.writeFile(thirdPath + '.koyomi.json', JSON.stringify({
      version: 1, series: {name: 'Other', key: 'other', position: 9},
    }));
    await scanShelf(print);
    assert.deepEqual(listSeriesBooks(third.bookId).map((item) => item.position), [9]);
    await fs.unlink(thirdPath + '.koyomi.json');
    await fs.writeFile(thirdPath, 'Scene X');
    await fs.utimes(thirdPath, newDate, newDate);
    await scanShelf(print);
    assert.notEqual(getBookContentRevision(third.bookId), stamp);

    database.close();
  } finally {
    process.chdir(previous);
    await fs.rm(root, {recursive: true, force: true});
  }
});

async function sampleEpub(image: Buffer) {
  const zip = new JSZip();
  zip.file('META-INF/container.xml', '<container><rootfiles><rootfile full-path="book.opf"/></rootfiles></container>');
  zip.file('book.opf', `<package><metadata><dc:title>Test</dc:title></metadata><manifest>
    <item id="toc" properties="nav" href="nav.xhtml" media-type="application/xhtml+xml"/>
    <item id="a" href="Text/a.xhtml" media-type="application/xhtml+xml"/>
    </manifest><spine><itemref idref="a"/></spine></package>`);
  zip.file('nav.xhtml', `<nav epub:type="toc"><ol><li><a href="Text/a.xhtml">Cover</a></li>
    <li><a href="Text/a.xhtml#one">Opening</a></li><li><a href="Text/a.xhtml#two">Extra</a></li></ol></nav>`);
  zip.file('Text/a.xhtml', '<body><img src="../1.png"/><img id="one" src="../2.png"/><svg id="two"><image href="../3.png"/></svg></body>');
  for (let i = 1; i <= 3; i++) zip.file(i + '.png', image);
  return zip.generateAsync({type: 'nodebuffer'});
}
