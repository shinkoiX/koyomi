import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import JSZip from 'jszip';
import sharp from 'sharp';
import type {ChromeDevToolsClient} from '../benchmarks/chromeDevToolsClient.js';
import {dispatchMouse, evaluate, navigate, waitForExpression} from './readerSelectionBrowserInput.js';

export async function checkMangaVolumePrompt(
  client: ChromeDevToolsClient, sessionId: string, url: string, root: string,
) {
  const {createShelf} = await import('../library/shelfRepository.js');
  const {scanShelf} = await import('../scanning/shelfScanner.js');
  const {listBooksByShelfId} = await import('../books/bookRepository.js');
  const {getMangaReaderAppearanceSettings, updateMangaReaderAppearanceSettings} =
    await import('../settings/mangaReaderAppearanceSettingsRepository.js');
  const folder = path.join(root, 'manga');
  const modes = ['scroll', 'pageTurn'] as const;
  for (const mode of modes) {
    const book = path.join(folder, mode);
    await fs.mkdir(book, {recursive: true});
    for (const volume of [0, 0.5]) {
      const zip = new JSZip();
      const background = volume === 0 ? 'blue' : 'orange';
      const image = await sharp({create: {width: 160, height: 240, channels: 3, background}}).png().toBuffer();
      zip.file('001.png', image);
      await fs.writeFile(path.join(book, `Volume ${volume}.cbz`), await zip.generateAsync({type: 'nodebuffer'}));
    }
  }
  const shelf = createShelf({name: 'Manga', bookType: 'Manga', uploadsPath: folder, watchedPath: ''});
  assert.deepEqual((await scanShelf(shelf)).errors, []);
  const books = listBooksByShelfId(shelf.id);
  assert.equal(books.length, modes.length);

  const run = (expression: string) => evaluate(client, sessionId, expression);
  const until = (expression: string) => waitForExpression(client, sessionId, expression);
  const page = (volume: number) => `document.querySelector('img[alt^="Volume ${volume} "]')?.naturalWidth > 0`;
  for (const [index, readingMode] of modes.entries()) {
    updateMangaReaderAppearanceSettings({...getMangaReaderAppearanceSettings(), readingMode});
    await navigate(client, sessionId, `${url}/read/${books[index].id}`);
    await until(page(0));
    const request = async (next: boolean) => {
      if (readingMode === 'scroll') {
        const name = next ? 'Next Volume' : 'Previous Volume';
        await run(`Array.from(document.querySelectorAll('button')).find(b => b.innerText === '${name}').click()`);
      } else {
        const point = {x: next ? 32 : 355, y: 420};
        await until(`document.elementFromPoint(${point.x}, ${point.y})?.closest('.reader-manga-page-turn') != null`);
        await dispatchMouse(client, sessionId, 'mousePressed', point);
        await dispatchMouse(client, sessionId, 'mouseReleased', point);
      }
      await until(`document.querySelector('dialog[open]')?.innerText.includes('Vol. ${next ? 0.5 : 0}')`);
      assert.equal(await run(page(next ? 0 : 0.5)), true);
    };
    await request(true);
    await run(`document.querySelector('dialog button').click()`);
    await until(`!document.querySelector('dialog')`);
    assert.equal(await run(page(0)), true);
    await request(true);
    await run(`document.querySelector('dialog button:last-child').click()`);
    await until(page(0.5));
    await request(false);
    await run(`document.querySelector('dialog button:last-child').click()`);
    await until(page(0));
  }
  console.log('Manga volume confirmation passed for scroll, page turn, cancel and reverse navigation.');
}
