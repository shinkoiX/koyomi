import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import fs from 'node:fs/promises';
import type {Server} from 'node:http';
import os from 'node:os';
import path from 'node:path';
import {launchChromeDevTools, type LaunchedChromeDevTools} from '../benchmarks/chromeDevToolsClient.js';
import {createBrowserTestAuthCookie, createBrowserTestTarget, listenOnRandomPort} from './readerBrowserSession.js';
import {checkMangaVolumePrompt} from './readerMangaVolumeBrowserScenario.js';
import {dispatchMouse, evaluate, navigate, wait, waitForExpression} from './readerSelectionBrowserInput.js';

const root = await fs.mkdtemp(path.join(os.tmpdir(), 'reader-continuation-'));
const username = randomUUID();
const password = randomUUID();
Object.assign(process.env, {
  KOYOMI_AUTH_MODE: 'local',
  KOYOMI_AUTH_COOKIE_SECURE: 'false',
  KOYOMI_AUTH_USERNAME: username,
  KOYOMI_AUTH_PASSWORD: password,
  KOYOMI_AUTH_PASSWORD_HASH: '',
  KOYOMI_DATA_DIRECTORY: path.join(root, 'data'),
  KOYOMI_LIBRARY_ROOTS: root,
  KOYOMI_SECRET_KEY: randomUUID(),
  LOG_STDOUT: 'false',
  LOG_PRETTY: 'false',
});

let chrome: LaunchedChromeDevTools | undefined;
let server: Server | undefined;
const {database} = await import('../database.js');
try {
  const {createKoyomiApp} = await import('../app.js');
  const {createShelf} = await import('../library/shelfRepository.js');
  const {scanShelf} = await import('../scanning/shelfScanner.js');
  const {listBooksByShelfId} = await import('../books/bookRepository.js');
  const {getBookContentRevision} = await import('../books/bookFileRepository.js');
  const {saveReadingProgress} = await import('../library/readingProgressService.js');
  const {getCurrentReadingProgress} = await import('../library/readingProgressQueryService.js');
  const {getReaderAppearanceSettings, updateReaderAppearanceSettings} =
    await import('../settings/readerAppearanceSettingsRepository.js');
  const folder = path.join(root, 'books');
  await fs.mkdir(folder);
  const shelf = createShelf({name: 'Books', bookType: 'NovelPublished', uploadsPath: folder, watchedPath: ''});
  for (const position of [0, 0.5]) {
    const filename = path.join(folder, `Example ${position}.txt`);
    const body = position === 0
      ? 'First volume intro.\nChapter 2\nA brief ending.'
      : 'First scene.\nChapter 2\nResumed scene.';
    await fs.writeFile(filename, 'Chapter 1\n' + body);
    await fs.writeFile(filename + '.koyomi.json', JSON.stringify({
      version: 1, series: {name: 'Example', position, key: 'example'},
    }));
  }
  assert.deepEqual((await scanShelf(shelf)).errors, []);
  const [first, second] = listBooksByShelfId(shelf.id).sort((a, b) => a.title.localeCompare(b.title));
  saveReadingProgress({
    bookId: second.id, contentRevision: getBookContentRevision(second.id),
    chapterId: 'txt-chapter-2', chapterTitle: 'Chapter 2', paragraphIndex: 1,
    paragraphOffsetPx: 0, chapterProgress: 0.3, bookProgress: 0.65,
  });
  const saved = getCurrentReadingProgress(second.id);
  let payloads = 0;
  const app = createKoyomiApp();
  server = await listenOnRandomPort(app);
  server.on('request', (req) => {
    if (req.url?.split('?')[0] === `/api/books/${second.id}/reader`) payloads++;
  });
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const url = `http://127.0.0.1:${address.port}`;
  chrome = await launchChromeDevTools();
  const client = chrome.client;
  const cookie = await createBrowserTestAuthCookie(url, username, password);
  const {sessionId} = await createBrowserTestTarget(client, url, cookie);
  const run = (expression: string) => evaluate(client, sessionId, expression);
  const until = (expression: string) => waitForExpression(client, sessionId, expression);
  const nextButton = `Array.from(document.querySelectorAll("button")).find(b => b.innerText === "Next Book")`;
  const previousButton = `Array.from(document.querySelectorAll("button")).find(b => b.innerText === "Previous Book")`;
  for (const readingMode of ['scroll', 'pageTurn'] as const) {
    updateReaderAppearanceSettings({...getReaderAppearanceSettings(), readingMode, readingDirection: 'horizontal'});
    await navigate(client, sessionId, `${url}/read/${first.id}`);
    await until(`document.body.innerText.includes('First volume intro.')`);
    if (readingMode === 'scroll') {
      await run(`Array.from(document.querySelectorAll("button")).find(b => b.innerText === "Next Chapter")?.click()`);
    } else {
      await dispatchMouse(client, sessionId, 'mousePressed', {x: 360, y: 390});
      await dispatchMouse(client, sessionId, 'mouseReleased', {x: 360, y: 390});
      await wait(400);
    }
    await until(`document.body.innerText.includes('A brief ending.')`);
    await until(`performance.getEntriesByType('resource').some(r => r.name.endsWith('/next-book'))`);
    await wait(200);
    assert.equal(await run('document.querySelector("dialog") === null'), true);
    const advance = async () => {
      if (readingMode === 'scroll') {
        await until(`!!(${nextButton})`);
        await run(`(${nextButton}).click()`);
      } else {
        await dispatchMouse(client, sessionId, 'mousePressed', {x: 360, y: 390});
        await dispatchMouse(client, sessionId, 'mouseReleased', {x: 360, y: 390});
      }
      await until(`document.querySelector('dialog[open]')?.innerText.includes('Continue Reading')`);
      assert.equal(await run(`document.querySelector('dialog').innerText.includes('Vol. 0.5 · Chapter 2')`), true);
      assert.equal(await run(`document.querySelector('dialog').innerText.includes('65%')`), true);
    };
    await advance();
    await run(`document.querySelector('dialog button').click()`);
    await until(`!document.querySelector('dialog')`);
    assert.deepEqual(getCurrentReadingProgress(second.id), saved);
    if (readingMode === 'scroll') continue;
    const before = payloads;
    await advance();
    await run(`document.querySelector('dialog button:last-child').click()`);
    await until(`document.body.innerText.includes('Resumed scene.')`);
    assert.equal(payloads - before, 1);
    assert.equal(getCurrentReadingProgress(first.id)?.bookProgress, 1);

    // Navigate to Chapter 1 of Vol 0.5 and verify turning back restores Vol 0's saved 100% position.
    await dispatchMouse(client, sessionId, 'mousePressed', {x: 30, y: 390});
    await dispatchMouse(client, sessionId, 'mouseReleased', {x: 30, y: 390});
    await until(`document.body.innerText.includes('First scene.')`);
    await until(`performance.getEntriesByType('resource').some(r => r.name.endsWith('/previous-book'))`);
    await wait(400);
    await dispatchMouse(client, sessionId, 'mousePressed', {x: 30, y: 390});
    await dispatchMouse(client, sessionId, 'mouseReleased', {x: 30, y: 390});
    await until(`document.querySelector('dialog[open]')?.innerText.includes('Previous Book')`);
    assert.equal(await run(`document.querySelector('dialog').innerText.includes('100%')`), true);
    await run(`document.querySelector('dialog button:last-child').click()`);
    await until(`document.body.innerText.includes('A brief ending.')`);
    await wait(300);
    assert.equal(getCurrentReadingProgress(first.id)?.bookProgress, 1);
    assert.notEqual(getCurrentReadingProgress(second.id)?.bookProgress, 1);
    await run('history.back()');
    await until(`document.body.innerText.includes('Resumed scene.') || document.body.innerText.includes('First scene.')`);
    await run('history.back()');
    await until(`document.body.innerText.includes('A brief ending.')`);
    await wait(1100);
    assert.equal(getCurrentReadingProgress(first.id)?.bookProgress, 1);
  }
  // Verify scroll-mode Previous Book restores a partially read previous book to its exact saved chapter (not forced to end).
  updateReaderAppearanceSettings({...getReaderAppearanceSettings(), readingMode: 'scroll', readingDirection: 'horizontal'});
  saveReadingProgress({
    bookId: first.id, contentRevision: getBookContentRevision(first.id),
    chapterId: 'txt-chapter-1', chapterTitle: 'Chapter 1', paragraphIndex: 0,
    paragraphOffsetPx: 0, chapterProgress: 0.2, bookProgress: 0.1,
  });
  saveReadingProgress({
    bookId: second.id, contentRevision: getBookContentRevision(second.id),
    chapterId: 'txt-chapter-1', chapterTitle: 'Chapter 1', paragraphIndex: 0,
    paragraphOffsetPx: 0, chapterProgress: 0, bookProgress: 0.1,
  });
  await navigate(client, sessionId, `${url}/read/${second.id}`);
  await until(`document.body.innerText.includes('First scene.')`);
  await until(`!!(${previousButton})`);
  await run(`(${previousButton}).click()`);
  await until(`document.querySelector('dialog[open]')?.innerText.includes('Previous Book')`);
  assert.equal(await run(`document.querySelector('dialog').innerText.includes('10%')`), true);
  await run(`document.querySelector('dialog button:last-child').click()`);
  await until(`document.body.innerText.includes('First volume intro.')`);

  // Verify advancing to a completed (100%) next book restores its 100% position instead of resetting to 0%.
  saveReadingProgress({
    bookId: first.id, contentRevision: getBookContentRevision(first.id),
    chapterId: 'txt-chapter-2', chapterTitle: 'Chapter 2', paragraphIndex: 0,
    paragraphOffsetPx: 0, chapterProgress: 1, bookProgress: 1,
  });
  saveReadingProgress({
    bookId: second.id, contentRevision: getBookContentRevision(second.id),
    chapterId: 'txt-chapter-2', chapterTitle: 'Chapter 2', paragraphIndex: 0,
    paragraphOffsetPx: 0, chapterProgress: 1, bookProgress: 1,
  });
  await navigate(client, sessionId, `${url}/read/${first.id}`);
  await until(`document.body.innerText.includes('A brief ending.')`);
  await until(`!!(${nextButton})`);
  await run(`(${nextButton}).click()`);
  await until(`document.querySelector('dialog[open]')?.innerText.includes('Continue Reading')`);
  assert.equal(await run(`document.querySelector('dialog').innerText.includes('100%')`), true);
  assert.equal(await run(`document.querySelector('dialog').innerText.includes('Start Over')`), false);
  await run(`document.querySelector('dialog button:last-child').click()`);
  await until(`document.body.innerText.includes('Resumed scene.')`);
  await wait(1100);
  assert.equal(getCurrentReadingProgress(second.id)?.bookProgress, 1);
  console.log('Series continuation passed for scroll, page turn, cancel, resume, previous volume, completed 100%, request reuse and return.');
  await checkMangaVolumePrompt(client, sessionId, url, root);
} finally {
  await chrome?.close();
  server?.closeAllConnections();
  server?.close();
  database.close();
  await fs.rm(root, {recursive: true, force: true});
}
