import assert from 'node:assert/strict';
import {randomBytes, randomUUID} from 'node:crypto';
import fs from 'node:fs';
import type {Server} from 'node:http';
import os from 'node:os';
import path from 'node:path';

import type {Express} from 'express';

import {
  launchChromeDevTools,
  type ChromeDevToolsClient,
  type LaunchedChromeDevTools,
} from '../benchmarks/chromeDevToolsClient.js';
import {writeReaderSelectionEpub} from './readerSelectionBrowserFixture.js';
import {
  dispatchMouse,
  dispatchTouch,
  evaluate,
  wait,
  waitForExpression,
} from './readerSelectionBrowserInput.js';

const browserTestUsername = `reader-selection-${randomUUID()}`;
const browserTestPassword = randomBytes(24).toString('base64url');
const browserTestSecretKey = randomBytes(32).toString('base64url');
const fixtureRootDirectoryPath = fs.mkdtempSync(path.join(os.tmpdir(), 'koyomi-reader-selection-'));

process.env.KOYOMI_AUTH_COOKIE_SECURE = 'false';
process.env.KOYOMI_AUTH_PASSWORD = browserTestPassword;
process.env.KOYOMI_AUTH_USERNAME = browserTestUsername;
process.env.KOYOMI_DATA_DIRECTORY = path.join(fixtureRootDirectoryPath, 'data');
process.env.KOYOMI_SECRET_KEY = browserTestSecretKey;
process.env.LOG_STDOUT = 'false';

let chrome: LaunchedChromeDevTools | null = null;
let closeDatabase: (() => void) | null = null;
let server: Server | null = null;

try {
  const epubPath = path.join(fixtureRootDirectoryPath, 'library', 'reader-selection.epub');
  await writeReaderSelectionEpub(epubPath);
  const [
    {createKoyomiApp},
    {createBookFile},
    {createBook},
    {database},
    {createShelf},
    {
      getReaderAppearanceSettings,
      updateReaderAppearanceSettings,
    },
  ] = await Promise.all([
    import('../app.js'),
    import('../books/bookFileRepository.js'),
    import('../books/bookRepository.js'),
    import('../database.js'),
    import('../library/shelfRepository.js'),
    import('../settings/readerAppearanceSettingsRepository.js'),
  ]);

  closeDatabase = () => database.close();
  const shelf = createShelf({
    bookType: 'NovelPublished',
    name: 'Reader Selection Browser Test',
    uploadsPath: path.dirname(epubPath),
    watchedPath: '',
  });
  const book = createBook({
    author: 'Browser Test',
    contentFingerprint: 'reader-selection-browser-test',
    cover: '',
    coverThumbnail: '',
    description: '',
    isbn: '',
    language: 'en',
    publishedAt: '',
    publisher: '',
    serialStartedAt: '',
    serialUpdatedAt: '',
    serialUrl: '',
    shelfId: shelf.id,
    subjects: [],
    title: 'Reader Selection Browser Test',
  });
  const epubStats = await fs.promises.stat(epubPath);

  createBookFile({
    bookId: book.id,
    contentFingerprint: 'reader-selection-browser-test',
    fileMtime: epubStats.mtimeMs,
    fileName: path.basename(epubPath),
    fileSize: epubStats.size,
    lastScannedAt: new Date().toISOString(),
    shelfId: shelf.id,
    sourceType: 'upload',
    storedPath: epubPath,
  });
  updateReaderAppearanceSettings({
    ...getReaderAppearanceSettings(),
    fontSize: 20,
    readingDirection: 'horizontal',
    readingMode: 'pageTurn',
  });

  server = await listenOnRandomPort(createKoyomiApp());
  const address = server.address();

  assert.ok(address && typeof address === 'object');
  const baseUrl = `http://127.0.0.1:${address.port}`;
  const authCookie = await createBrowserTestAuthCookie(baseUrl);
  chrome = await launchChromeDevTools();
  const target = await createBrowserTestTarget(chrome.client, baseUrl, authCookie);
  await navigate(
    chrome.client,
    target.sessionId,
    `${baseUrl}/read/${encodeURIComponent(book.id)}`,
  );
  await waitForExpression(
    chrome.client,
    target.sessionId,
    `document.querySelector('.reader-horizontal-page-turn .reader-paragraph') !== null
      && document.querySelector('[data-reader-page-index="0"]') !== null`,
  );

  const points = await evaluate<{
    bottom: number;
    firstPageSelectionLength: number;
    lastCharacter: {x: number; y: number};
    start: {x: number; y: number};
  }>(chrome.client, target.sessionId, `(() => {
    window.__getReaderSelectionTestPoints = () => {
    const frame = document.querySelector('.reader-horizontal-page-turn');
    const paragraph = frame.querySelector('.reader-paragraph');
    const content = frame.querySelector('.reader-content');
    const firstWalker = document.createTreeWalker(paragraph, NodeFilter.SHOW_TEXT);
    const firstText = firstWalker.nextNode();
    const startRange = document.createRange();
    startRange.setStart(firstText, 0);
    startRange.setEnd(firstText, Math.min(6, firstText.data.length));
    const startRect = startRange.getClientRects()[0];
    const walker = document.createTreeWalker(content, NodeFilter.SHOW_TEXT);
    let lastNode = null;
    let lastOffset = 0;
    let lastPoint = null;
    let node = walker.nextNode();

    while (node) {
      for (let offset = node.data.length - 1; offset >= 0; offset -= 1) {
        if (!/\\s/u.test(node.data[offset])) {
          const range = document.createRange();
          range.setStart(node, offset);
          range.setEnd(node, offset + 1);
          const rect = range.getClientRects()[0];

          if (rect) {
            lastNode = node;
            lastOffset = offset;
            lastPoint = {x: rect.right - 0.5, y: rect.top + rect.height / 2};
          }
          break;
        }
      }
      node = walker.nextNode();
    }

    const frameRect = frame.getBoundingClientRect();
    const firstPageSelectionRange = document.createRange();
    firstPageSelectionRange.setStart(firstText, 0);
    firstPageSelectionRange.setEnd(content, content.childNodes.length);
    window.__readerSelectionTestDom = {firstText, lastNode, lastOffset};
    return {
      bottom: frameRect.bottom - 2,
      firstPageSelectionLength: firstPageSelectionRange.toString().length,
      lastCharacter: lastPoint,
      start: {
        x: startRect.left + startRect.width / 2,
        y: startRect.top + startRect.height / 2,
      },
    };
    };
    return window.__getReaderSelectionTestPoints();
  })()`);
  await dispatchTouch(chrome.client, target.sessionId, 'touchStart', points.start);
  await wait(520);
  await waitForExpression(
    chrome.client,
    target.sessionId,
    `document.querySelectorAll('.reader-touch-selection-highlight').length > 0
      && document.getSelection().isCollapsed`,
  );
  await dispatchTouch(chrome.client, target.sessionId, 'touchMove', points.lastCharacter);
  await wait(80);
  await dispatchTouch(chrome.client, target.sessionId, 'touchMove', {
    x: points.lastCharacter.x,
    y: points.bottom,
  });
  await waitForExpression(
    chrome.client,
    target.sessionId,
    `document.querySelector('.reader-cross-page-selection-track') !== null`,
  );
  await wait(320);
  const scrollTopBeforeRelease = await evaluate<number>(
    chrome.client,
    target.sessionId,
    `document.querySelector('.reader-cross-page-selection-track').scrollTop`,
  );

  await dispatchTouch(chrome.client, target.sessionId, 'touchEnd');
  const scrollTopAtRelease = await evaluate<number>(
    chrome.client,
    target.sessionId,
    `document.querySelector('.reader-cross-page-selection-track').scrollTop`,
  );
  await wait(180);
  const result = await evaluate<{
    hasContextMenu: boolean;
    hasCustomSelection: boolean;
    hasNativeSelection: boolean;
    hasSelectionTrack: boolean;
    scrollTop: number;
  }>(chrome.client, target.sessionId, `(() => {
    const track = document.querySelector('.reader-cross-page-selection-track');
    return {
      hasContextMenu: document.querySelector('[data-reader-selection-menu="true"]') !== null,
      hasCustomSelection: document.querySelectorAll('.reader-touch-selection-highlight').length > 0,
      hasNativeSelection: !document.getSelection().isCollapsed,
      hasSelectionTrack: track !== null,
      scrollTop: track?.scrollTop ?? -1,
    };
  })()`);

  assert.ok(scrollTopBeforeRelease > 0, 'Touch selection did not auto-scroll into the next page.');
  assert.equal(result.hasContextMenu, true);
  assert.equal(result.hasCustomSelection, true);
  assert.equal(result.hasNativeSelection, false);
  assert.equal(result.hasSelectionTrack, true);
  assert.ok(
    Math.abs(result.scrollTop - scrollTopAtRelease) < 2,
    `Selection auto-scroll continued after touchend: ${scrollTopAtRelease} -> ${result.scrollTop}.`,
  );
  await evaluate(chrome.client, target.sessionId, `(() => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: async (text) => {
          window.__readerCopiedText = text;
        },
      },
    });
    const copyButton = Array.from(
      document.querySelectorAll('[data-reader-selection-menu="true"] button'),
    ).find((button) => button.textContent.trim() === 'Copy');
    copyButton.click();
  })()`);
  await waitForExpression(
    chrome.client,
    target.sessionId,
    `document.querySelector('.reader-cross-page-selection-track') === null
      && document.querySelector('.reader-viewport').dataset.readerTouchSelectionActive === 'false'`,
  );
  const clearedResult = await evaluate<{
    copiedText: string;
    currentPage: number;
  }>(chrome.client, target.sessionId, `(() => ({
    copiedText: window.__readerCopiedText,
    currentPage: Number(
      document.querySelector('.reader-viewport').dataset.readerHorizontalPageIndex,
    ),
  }))()`);

  assert.ok(
    clearedResult.copiedText.length > points.firstPageSelectionLength,
    'The selection menu did not receive text from the expanded next page.',
  );
  assert.ok(clearedResult.currentPage > 0, 'Clearing the selection did not settle on the focus page.');
  await Promise.all([
    chrome.client.send('Emulation.setDeviceMetricsOverride', {
      deviceScaleFactor: 1,
      height: 800,
      mobile: false,
      width: 1280,
    }, target.sessionId),
    chrome.client.send('Emulation.setTouchEmulationEnabled', {
      enabled: false,
    }, target.sessionId),
  ]);
  await wait(240);
  const mousePoints = await evaluate<typeof points>(
    chrome.client,
    target.sessionId,
    'window.__getReaderSelectionTestPoints()',
  );
  await dispatchMouse(chrome.client, target.sessionId, 'mousePressed', mousePoints.start);
  await evaluate(chrome.client, target.sessionId, `(() => {
    const {firstText, lastNode, lastOffset} = window.__readerSelectionTestDom;
    document.getSelection().setBaseAndExtent(firstText, 0, lastNode, lastOffset + 1);
  })()`);
  await dispatchMouse(chrome.client, target.sessionId, 'mouseMoved', mousePoints.lastCharacter);
  await wait(80);
  await dispatchMouse(chrome.client, target.sessionId, 'mouseMoved', {
    x: mousePoints.lastCharacter.x,
    y: mousePoints.bottom,
  });
  await waitForExpression(
    chrome.client,
    target.sessionId,
    `document.querySelector('.reader-cross-page-selection-track') !== null`,
  );
  await dispatchMouse(chrome.client, target.sessionId, 'mouseReleased', {
    x: mousePoints.lastCharacter.x,
    y: mousePoints.bottom,
  });
  const desktopSelectionActive = await evaluate<boolean>(
    chrome.client,
    target.sessionId,
    `document.getSelection().toString().trim().length > 0
      && document.querySelector('.reader-cross-page-selection-track') !== null`,
  );

  assert.equal(desktopSelectionActive, true);
  await evaluate(chrome.client, target.sessionId, 'document.getSelection().removeAllRanges()');
  await waitForExpression(
    chrome.client,
    target.sessionId,
    `document.querySelector('.reader-cross-page-selection-track') === null`,
  );
  updateReaderAppearanceSettings({
    ...getReaderAppearanceSettings(),
    readingDirection: 'vertical',
    readingMode: 'pageTurn',
  });
  await Promise.all([
    chrome.client.send('Emulation.setDeviceMetricsOverride', {
      deviceScaleFactor: 2,
      height: 844,
      mobile: true,
      width: 390,
    }, target.sessionId),
    chrome.client.send('Emulation.setTouchEmulationEnabled', {
      enabled: true,
      maxTouchPoints: 1,
    }, target.sessionId),
  ]);
  await navigate(
    chrome.client,
    target.sessionId,
    `${baseUrl}/read/${encodeURIComponent(book.id)}`,
  );
  await waitForExpression(
    chrome.client,
    target.sessionId,
    `document.querySelector('.reader-vertical-page-turn .reader-paragraph') !== null`,
  );
  const verticalPoint = await evaluate<{x: number; y: number}>(
    chrome.client,
    target.sessionId,
    `(() => {
      const paragraph = document.querySelector('.reader-vertical-page-turn .reader-paragraph');
      const text = document.createTreeWalker(paragraph, NodeFilter.SHOW_TEXT).nextNode();
      const range = document.createRange();
      range.setStart(text, 0);
      range.setEnd(text, 1);
      const rect = range.getClientRects()[0];
      return {x: rect.left + rect.width / 2, y: rect.top + rect.height / 2};
    })()`,
  );
  await dispatchTouch(chrome.client, target.sessionId, 'touchStart', verticalPoint);
  await wait(520);
  await waitForExpression(
    chrome.client,
    target.sessionId,
    `document.querySelector('.reader-touch-selection-highlight') !== null
      && document.getSelection().isCollapsed`,
  );
  await dispatchTouch(chrome.client, target.sessionId, 'touchMove', {
    x: verticalPoint.x,
    y: 842,
  });
  await wait(120);
  const verticalSelectionStayedOnPage = await evaluate<boolean>(
    chrome.client,
    target.sessionId,
    `document.querySelector('.reader-cross-page-selection-track') === null`,
  );
  await dispatchTouch(chrome.client, target.sessionId, 'touchEnd');

  assert.equal(verticalSelectionStayedOnPage, true);
  process.stdout.write(`${JSON.stringify({
    browserTest: 'reader-selection',
    copiedTextLength: clearedResult.copiedText.length,
    desktopCrossPageSelection: desktopSelectionActive,
    focusPageAfterClear: clearedResult.currentPage,
    scrollTopAfterRelease: result.scrollTop,
    scrollTopAtRelease,
    scrollTopBeforeRelease,
    verticalSelectionStayedOnPage,
  }, null, 2)}\n`);
} finally {
  if (chrome) {
    await chrome.close();
  }

  if (server) {
    server.closeAllConnections();
    await new Promise<void>((resolve) => server?.close(() => resolve()));
  }

  closeDatabase?.();
  fs.rmSync(fixtureRootDirectoryPath, {force: true, recursive: true});
}

async function createBrowserTestTarget(
  client: ChromeDevToolsClient,
  baseUrl: string,
  authCookie: {name: string; value: string},
) {
  const {targetId} = await client.send<{targetId: string}>('Target.createTarget', {url: 'about:blank'});
  const {sessionId} = await client.send<{sessionId: string}>('Target.attachToTarget', {
    flatten: true,
    targetId,
  });

  await Promise.all([
    client.send('Page.enable', {}, sessionId),
    client.send('Runtime.enable', {}, sessionId),
    client.send('Network.enable', {}, sessionId),
    client.send('Emulation.setDeviceMetricsOverride', {
      deviceScaleFactor: 2,
      height: 844,
      mobile: true,
      width: 390,
    }, sessionId),
    client.send('Emulation.setTouchEmulationEnabled', {
      enabled: true,
      maxTouchPoints: 1,
    }, sessionId),
  ]);
  const cookieResult = await client.send<{success: boolean}>('Network.setCookie', {
    name: authCookie.name,
    sameSite: 'Lax',
    url: baseUrl,
    value: authCookie.value,
  }, sessionId);

  assert.equal(cookieResult.success, true);
  return {sessionId, targetId};
}

async function navigate(
  client: ChromeDevToolsClient,
  sessionId: string,
  url: string,
) {
  const loaded = client.once('Page.loadEventFired', sessionId);
  await client.send('Page.navigate', {url}, sessionId);
  await loaded;
}

async function createBrowserTestAuthCookie(baseUrl: string) {
  const response = await fetch(`${baseUrl}/api/auth/login`, {
    body: JSON.stringify({
      password: browserTestPassword,
      username: browserTestUsername,
    }),
    headers: {
      'content-type': 'application/json',
      origin: baseUrl,
    },
    method: 'POST',
  });
  const setCookie = response.headers.getSetCookie()[0];
  const cookiePair = setCookie?.split(';', 1)[0];
  const separatorIndex = cookiePair?.indexOf('=') ?? -1;

  assert.equal(response.status, 200);
  assert.ok(cookiePair && separatorIndex > 0);

  return {
    name: cookiePair.slice(0, separatorIndex),
    value: decodeURIComponent(cookiePair.slice(separatorIndex + 1)),
  };
}

function listenOnRandomPort(app: Express) {
  return new Promise<Server>((resolve) => {
    const nextServer = app.listen(0, '127.0.0.1', () => resolve(nextServer));
  });
}
