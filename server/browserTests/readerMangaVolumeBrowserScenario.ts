import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import JSZip from 'jszip';
import sharp from 'sharp';
import type {ChromeDevToolsClient} from '../benchmarks/chromeDevToolsClient.js';
import {dispatchMouse, evaluate, navigate, wait, waitForExpression} from './readerSelectionBrowserInput.js';

export async function checkMangaVolumePrompt(
  client: ChromeDevToolsClient, sessionId: string, url: string, root: string,
) {
  const {createShelf} = await import('../library/shelfRepository.js');
  const {scanShelf} = await import('../scanning/shelfScanner.js');
  const {listBooksByShelfId} = await import('../books/bookRepository.js');
  const {listBookFilesByShelfId, getBookContentRevision} = await import('../books/bookFileRepository.js');
  const {getCurrentReadingProgress} = await import('../library/readingProgressQueryService.js');
  const {saveReadingProgress} = await import('../library/readingProgressService.js');
  const {getMangaReaderAppearanceSettings, updateMangaReaderAppearanceSettings} =
    await import('../settings/mangaReaderAppearanceSettingsRepository.js');
  const folder = path.join(root, 'manga');
  const modes = ['scroll', 'pageTurn'] as const;
  for (const mode of modes) {
    const book = path.join(folder, mode);
    await fs.mkdir(book, {recursive: true});
    for (const volume of [0, 0.5]) {
      const zip = new JSZip();
      const background = volume === 0 ? (mode === 'scroll' ? 'blue' : 'teal') : (mode === 'scroll' ? 'orange' : 'purple');
      const image = await sharp({create: {width: 160, height: 240, channels: 3, background}}).png().toBuffer();
      zip.file('001.png', image);
      if (volume === 0) {
        const secondImage = await sharp({create: {width: 160, height: 240, channels: 3, background: 'green'}}).png().toBuffer();
        zip.file('002.png', secondImage);
      }
      await fs.writeFile(path.join(book, `Volume ${volume}.cbz`), await zip.generateAsync({type: 'nodebuffer'}));
    }
  }
  const standaloneZip = new JSZip();
  const standaloneImage = await sharp({create: {width: 160, height: 240, channels: 3, background: 'gray'}}).png().toBuffer();
  standaloneZip.file('001.png', standaloneImage);
  await fs.writeFile(path.join(folder, 'OneShot.cbz'), await standaloneZip.generateAsync({type: 'nodebuffer'}));
  const shelf = createShelf({name: 'Manga', bookType: 'Manga', uploadsPath: folder, watchedPath: ''});
  assert.deepEqual((await scanShelf(shelf)).errors, []);
  const books = listBooksByShelfId(shelf.id);
  const files = listBookFilesByShelfId(shelf.id);
  assert.equal(books.length, modes.length * 2 + 1);

  const run = (expression: string) => evaluate(client, sessionId, expression);
  const until = (expression: string) => waitForExpression(client, sessionId, expression);
  const page = (volume: number, pageNumber = 1) =>
    `document.querySelector('img[alt="Volume ${volume} Page ${pageNumber}"]')?.naturalWidth > 0`;
  for (const readingMode of modes) {
    const firstFile = files.find((file) => file.storedPath.includes(`/${readingMode}/Volume 0.cbz`))!;
    updateMangaReaderAppearanceSettings({...getMangaReaderAppearanceSettings(), readingMode});
    await navigate(client, sessionId, `${url}/read/${firstFile.bookId}`);
    await until(page(0, 1));
    await until(`performance.getEntriesByType('resource').some(r => r.name.endsWith('/next-book'))`);
    if (readingMode === 'pageTurn') {
      const nextPoint = {x: 32, y: 420};
      await until(`document.elementFromPoint(${nextPoint.x}, ${nextPoint.y})?.closest('.reader-manga-page-turn') != null`);
      await dispatchMouse(client, sessionId, 'mousePressed', nextPoint);
      await dispatchMouse(client, sessionId, 'mouseReleased', nextPoint);
      await until(page(0, 2));
      await wait(400);
    }
    const requestNext = async () => {
      if (readingMode === 'scroll') {
        await until(`!!Array.from(document.querySelectorAll('button')).find(b => b.innerText === 'Next Book')`);
        await run(`Array.from(document.querySelectorAll('button')).find(b => b.innerText === 'Next Book').click()`);
      } else {
        const point = {x: 32, y: 420};
        await until(`document.elementFromPoint(${point.x}, ${point.y})?.closest('.reader-manga-page-turn') != null`);
        await dispatchMouse(client, sessionId, 'mousePressed', point);
        await dispatchMouse(client, sessionId, 'mouseReleased', point);
      }
      await until(`document.querySelector('dialog[open]')?.innerText.includes('Vol. 0.5')`);
      assert.equal(await run(page(0, readingMode === 'pageTurn' ? 2 : 1)), true);
    };
    await requestNext();
    await run(`document.querySelector('dialog button').click()`);
    await until(`!document.querySelector('dialog')`);
    await requestNext();
    await run(`document.querySelector('dialog button:last-child').click()`);
    await until(page(0.5, 1));

    // From Volume 0.5 Page 1, return to finished Volume 0 and verify it restores Volume 0's 100% last page (Page 2).
    assert.equal(getCurrentReadingProgress(firstFile.bookId)?.bookProgress, 1);
    await until(`performance.getEntriesByType('resource').some(r => r.name.endsWith('/previous-book'))`);
    const requestPrevious = async () => {
      if (readingMode === 'scroll') {
        await until(`!!Array.from(document.querySelectorAll('button')).find(b => b.innerText === 'Previous Book')`);
        await run(`Array.from(document.querySelectorAll('button')).find(b => b.innerText === 'Previous Book').click()`);
      } else {
        const point = {x: 358, y: 420};
        await until(`document.elementFromPoint(${point.x}, ${point.y})?.closest('.reader-manga-page-turn') != null`);
        await dispatchMouse(client, sessionId, 'mousePressed', point);
        await dispatchMouse(client, sessionId, 'mouseReleased', point);
      }
      await until(`document.querySelector('dialog[open]')?.innerText.includes('Previous Book')`);
    };
    await requestPrevious();
    assert.equal(await run(`document.querySelector('dialog').innerText.includes('100%')`), true);
    await run(`document.querySelector('dialog button').click()`);
    await until(`!document.querySelector('dialog')`);
    assert.equal(await run(page(0.5, 1)), true);
    await requestPrevious();
    await run(`document.querySelector('dialog button:last-child').click()`);
    await until(page(0, 2));
    if (readingMode === 'pageTurn') {
      assert.equal(await run(page(0, 1)), false);
      await wait(1100);
      assert.equal(getCurrentReadingProgress(firstFile.bookId)?.bookProgress, 1);

      // Verify returning to a partially read previous volume restores its saved page (Page 1), not the last page.
      const secondFile = files.find((file) => file.storedPath.includes(`/${readingMode}/Volume 0.5.cbz`))!;
      saveReadingProgress({
        bookId: firstFile.bookId,
        contentRevision: getBookContentRevision(firstFile.bookId),
        chapterId: firstFile.id,
        chapterTitle: 'Volume 0',
        paragraphIndex: 0,
        paragraphOffsetPx: 0,
        chapterProgress: 0,
        bookProgress: 0,
      });
      await navigate(client, sessionId, `${url}/read/${secondFile.bookId}`);
      await until(page(0.5, 1));
      await until(`performance.getEntriesByType('resource').some(r => r.name.endsWith('/previous-book'))`);
      await requestPrevious();
      await run(`document.querySelector('dialog button:last-child').click()`);
      await until(page(0, 1));
      assert.equal(await run(page(0, 2)), false);

      // Verify manga without internal TOC opens drawer directly on series Volumes and switches to Vol 0.5.
      await run(`document.querySelector('button[title="Volumes"]')?.click()`);
      await until(`document.body.innerText.includes('Vol. 0.5')`);
      assert.equal(await run(`document.querySelector('[role="tablist"]') === null`), true);
      await run(`Array.from(document.querySelectorAll('button')).find(b => b.textContent?.includes('Vol. 0.5')).click()`);
      await until(page(0.5, 1));
    }
  }
  // Verify standalone 1-volume manga without TOC or series shows empty TOC message.
  const oneShotFile = files.find((file) => file.storedPath.endsWith('/OneShot.cbz'))!;
  await navigate(client, sessionId, `${url}/read/${oneShotFile.bookId}`);
  await until(`document.querySelector('img[alt="OneShot Page 1"]')?.naturalWidth > 0`);
  await run(`document.querySelector('button[title="Table of Contents"]')?.click()`);
  await until(`document.body.innerText.includes('No table of contents available.')`);
  assert.equal(await run(`document.querySelector('[role="tablist"]') === null`), true);
  console.log('Manga series continuation passed for scroll, page turn, cancel, previous volume, TOC/volume drawer, and 100% persistence.');
}
