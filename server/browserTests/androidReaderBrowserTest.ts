import assert from 'node:assert/strict';
import {mkdir, writeFile} from 'node:fs/promises';
import path from 'node:path';

import {
  ChromeDevToolsClient,
  launchChromeDevTools,
  type LaunchedChromeDevTools,
} from '../benchmarks/chromeDevToolsClient.js';
import {
  androidReaderTallImage,
  androidReaderTestAppearance,
  installAndroidReaderTestBridge,
  illustratedHeadingChapter,
  type AndroidReaderSnapshot,
} from './androidReaderBrowserFixture.js';
import {startAndroidReaderBrowserHost, type AndroidReaderBrowserHost} from './androidReaderBrowserHost.js';
import {verifyBookStyleRegressions, verifyDelayedBookFont} from './androidBookStyleRegressions.js';

const repositoryDirectory = path.resolve(import.meta.dirname, '../..');
const webViewDebugUrl = process.env.ANDROID_READER_DEBUG_URL?.trim();
const outputDirectory = path.join(repositoryDirectory, 'build/android-reader-regressions',
  webViewDebugUrl ? 'android' : 'chromium');
let chrome: LaunchedChromeDevTools | undefined;
let browserHost: AndroidReaderBrowserHost | undefined;
let sessionId: string | undefined;
let client: ChromeDevToolsClient;
let publicationSequence = 0;
const results: string[] = [];

if (webViewDebugUrl) {
  client = await ChromeDevToolsClient.connect(webViewDebugUrl);
} else {
  chrome = await launchChromeDevTools();
  client = chrome.client;
  const {targetId} = await client.send<{targetId: string}>(
    'Target.createTarget', {url: 'about:blank'},
  );
  ({sessionId} = await client.send<{sessionId: string}>('Target.attachToTarget', {
    targetId, flatten: true,
  }));
}

try {
  if (chrome) {
    browserHost = await startAndroidReaderBrowserHost();
    await client.send('Page.enable', {}, sessionId);
    await setViewport(390, 844);
    const loaded = client.once('Page.loadEventFired', sessionId);
    await client.send('Page.navigate', {
      url: `${browserHost.url}/reader.html`,
    }, sessionId);
    await loaded;
  }
  await evaluate(installAndroidReaderTestBridge);
  for (const flow of ['horizontal', 'vertical']) {
    await applyConfig(flow);
    if (browserHost) await verifyDelayedIllustratedHeading(browserHost, flow);
    await verifyIllustrations(flow);
    await verifyBookStyles(flow);
    const harness = {evaluate, waitUntil, open: (key: string, paragraphs: string[], css: string) =>
      openPublication(key, paragraphs, null, css)};
    await verifyBookStyleRegressions(flow, harness);
    results.push(`${flow}: imports, document scopes, specificity, IDs, namespaces and ancestor display`);
    if (browserHost) {
      await verifyDelayedBookFont(flow, browserHost, harness);
      results.push(`${flow}: delayed embedded fonts invalidate pagination without clipped text`);
    }
  }
  if (chrome) {
    await setViewport(844, 390);
    await applyConfig('horizontal', {...androidReaderTestAppearance, marginTop: 2, marginBottom: 3});
    await verifyIllustrations('horizontal-landscape');
  }
  process.stdout.write(`${JSON.stringify({
    renderer: webViewDebugUrl ? 'Android WebView' : 'Android assets in Chromium',
    passed: results,
  }, null, 2)}\n`);
} finally {
  if (chrome) await chrome.close();
  else client.close();
  await browserHost?.close();
}

async function verifyDelayedIllustratedHeading(host: AndroidReaderBrowserHost, flow: string) {
  const image = host.deferImage();
  const paragraphs = illustratedHeadingChapter(image.url);
  try {
    await openPublication(`${flow}-delayed-heading-${++publicationSequence}`, paragraphs);
    const initialCount = (await snapshot()).pageCount;
    image.release();
    await waitUntil(`document.querySelector('.reader-page-surface[data-page-index="0"] img').naturalHeight > 0`);
    const firstPage = await evaluate<{
      text: string; imageBottom: number; contentBottom: number;
      width: number; height: number; scrollWidth: number; scrollHeight: number;
    }>(`(() => {
      const content = document.querySelector('.reader-page-surface[data-page-index="0"] .reader-page-content');
      return {
        text: content.textContent.trim(),
        imageBottom: content.querySelector('img').getBoundingClientRect().bottom,
        contentBottom: content.getBoundingClientRect().bottom,
        width: content.clientWidth, height: content.clientHeight,
        scrollWidth: content.scrollWidth, scrollHeight: content.scrollHeight
      };
    })()`);
    assert.ok(firstPage.scrollWidth <= firstPage.width + 1 && firstPage.scrollHeight <= firstPage.height + 1,
      `${flow}: image loading left chapter text outside the visible page: ${JSON.stringify(firstPage)}`);
    assert.ok(firstPage.imageBottom <= firstPage.contentBottom + 1,
      `${flow}: heading wrappers or anchors pushed the illustration below the page: ${JSON.stringify(firstPage)}`);
    if (flow === 'horizontal') {
      assert.equal(firstPage.text, '', `${flow}: opening text was packed underneath the unloaded illustration.`);
      await goToPage(1);
      assert.equal(await evaluate(`document.querySelector('.reader-page-surface[data-page-index="1"]')
        .textContent.includes('Opening paragraph after the illustration.')`), true,
      `${flow}: the second page skipped the chapter opening.`);
      const position = await evaluate<{
        paragraphIndex: number; paragraphOffsetPx: number; chapterProgress: number;
      }>(`(() => {
        const progress = window.__readerTestMessages.filter(message => message.startsWith('progress|')).at(-1);
        const [, , , paragraphIndex, paragraphOffsetPx, chapterProgress] = progress.split('|');
        return {paragraphIndex: Number(paragraphIndex), paragraphOffsetPx: Number(paragraphOffsetPx),
          chapterProgress: Math.fround(Number(chapterProgress))};
      })()`);
      const reopenedImage = host.deferImage();
      try {
        await openPublication(`${flow}-reopened-heading-${++publicationSequence}`,
          illustratedHeadingChapter(reopenedImage.url), position);
        assert.equal((await snapshot()).pageIndex, 1,
          'Reopening before the illustration loads moved the saved opening paragraph onto page one.');
        reopenedImage.release();
        await waitUntil(`document.querySelector('.reader-page-surface[data-page-index="0"] img').naturalHeight > 0`);
        assert.equal(await evaluate(`document.querySelector('.reader-page-surface[data-page-index="1"]')
          .textContent.includes('Opening paragraph after the illustration.')`), true);
      } finally {
        reopenedImage.release();
      }
    }
    await openPublication(`${flow}-loaded-heading-${++publicationSequence}`, paragraphs);
    assert.equal((await snapshot()).pageCount, initialCount,
      `${flow}: cached and delayed images changed the chapter pagination.`);
  } finally {
    image.release();
  }
  results.push(`${flow}: illustration headings keep the chapter opening visible with delayed/cached images`);
}

async function verifyIllustrations(label: string) {
  for (const dimensions of ['', ' width="267" height="2048"']) {
    const illustration = `<span><img class="reader-image-block"${dimensions} src="${androidReaderTallImage}"></span>`;
    await openPublication(`${label}-illustration-${++publicationSequence}`, [illustration]);
    const count = (await snapshot()).pageCount;
    await goToPage(count - 1);
    await waitUntil(`Array.from(document.querySelectorAll('.reader-page-surface img'))
      .every((image) => image.complete && image.naturalHeight > 0)`);
    const bounds = await evaluate<{
      image: {top: number; bottom: number; left: number; right: number; width: number; height: number};
      content: {top: number; bottom: number; left: number; right: number};
    }>(`(() => {
      const page = window.__readerTestSnapshot().pageIndex;
      const content = document.querySelector('.reader-page-surface[data-page-index="' + page + '"] .reader-page-content');
      return {
        image: content.querySelector('img').getBoundingClientRect().toJSON(),
        content: content.getBoundingClientRect().toJSON()
      };
    })()`);
    assert.ok(bounds.image.height > 0);
    assert.ok(bounds.image.top >= bounds.content.top - 1 && bounds.image.bottom <= bounds.content.bottom + 1,
      `${label}: the tall illustration extends beyond the page height: ${JSON.stringify(bounds)}`);
    assert.ok(bounds.image.left >= bounds.content.left - 1 && bounds.image.right <= bounds.content.right + 1);
    assert.ok(Math.abs(bounds.image.width / bounds.image.height - 267 / 2048) < 0.002,
      'The illustration aspect ratio changed.');
    await mkdir(outputDirectory, {recursive: true});
    const screenshot = await client.send<{data: string}>('Page.captureScreenshot', {}, sessionId);
    await writeFile(path.join(outputDirectory, `${label}-${dimensions ? 'sized' : 'unsized'}.png`),
      Buffer.from(screenshot.data, 'base64'));
  }
  results.push(`${label}: full illustration height with/without dimensions, nested markup and aspect ratio`);
}

async function verifyBookStyles(flow: string) {
  const label = `${flow}-book-styles`;
  const bookStylesheet = [
    '.reader-content .reader-epub-block { display: block; }',
    '.reader-content [data-epub-tag="p"].indent { text-indent: 3em; }',
  ].join('\n');
  const paragraphs = [
    '<span class="reader-epub-root reader-epub-ancestor" data-epub-tag="html">' +
      '<span class="reader-epub-block indent" data-epub-tag="p">Indented by the book stylesheet.</span></span>',
    '<span class="reader-epub-root reader-epub-ancestor" data-epub-tag="html">' +
      '<span class="reader-epub-block" data-epub-tag="p" style="text-indent: 5em">' +
      'Indented by an inline book style.</span></span>',
  ];
  const readStyles = () => evaluate<{
    hasStyleAttribute: boolean;
    inlineIndentEm: number;
    stylesheetIndentEm: number;
  }>(`(() => {
    const content = document.querySelector('.reader-page-surface[data-page-index="0"] .reader-page-content');
    const [styled, inline] = content.querySelectorAll('.reader-epub-block');
    const em = (element) => parseFloat(getComputedStyle(element).textIndent) /
      parseFloat(getComputedStyle(element).fontSize);
    return {
      hasStyleAttribute: inline.hasAttribute('style'),
      inlineIndentEm: Math.round(em(inline) * 10) / 10,
      stylesheetIndentEm: Math.round(em(styled) * 10) / 10,
    };
  })()`);

  await openPublication(`${label}-${++publicationSequence}`, paragraphs, null, bookStylesheet);
  const styled = await readStyles();
  assert.equal(styled.stylesheetIndentEm, 3, `${label}: the book stylesheet did not apply`);
  assert.equal(styled.inlineIndentEm, 5, `${label}: the inline book style did not apply on the page`);
  assert.equal(styled.hasStyleAttribute, false, `${label}: the inline style was left as a blocked attribute`);

  // Chapters from older servers or snapshots arrive without a stylesheet.
  await openPublication(`${label}-without-stylesheet-${++publicationSequence}`, paragraphs);
  const plain = await readStyles();
  assert.notEqual(plain.stylesheetIndentEm, 3, `${label}: the previous book stylesheet stayed active`);
  results.push(`${label}: scoped stylesheet and inline styles apply under the reader CSP and clear without one`);
}

async function openPublication(
  key: string,
  paragraphs: string[],
  position: {paragraphIndex: number; paragraphOffsetPx: number; chapterProgress: number} | null = null,
  bookStylesheet: string | null = null,
) {
  await evaluate(`window.__readerTestMessages = [];
    window.koyomiReader.setPublication(${JSON.stringify(key)}, 'chapter', 'Regression chapter',
      ${JSON.stringify(paragraphs)}, ${JSON.stringify(position)}, null, false, false,
      ${JSON.stringify(bookStylesheet)})`);
  await waitUntil(`window.__readerTestMessages.some(message => message.startsWith('ready|'))`);
}

async function applyConfig(flow: string, appearance = androidReaderTestAppearance) {
  await evaluate(`window.__readerTestMessages = [];
    window.koyomiReader.applyConfig(${JSON.stringify(flow)}, 'pageTurn',
      ${JSON.stringify(appearance)}, null, false, {})`);
  await waitUntil(`window.__readerTestMessages.some(message => message.startsWith('ready|'))`);
}

async function goToPage(page: number) {
  await evaluate(`window.koyomiReader.goToPage(${page})`);
  await waitUntil(`window.__readerTestSnapshot().pageIndex === ${page}`);
  return snapshot();
}

function snapshot() {
  return evaluate<AndroidReaderSnapshot>('window.__readerTestSnapshot()');
}

function setViewport(width: number, height: number) {
  return client.send('Emulation.setDeviceMetricsOverride', {
    width, height, deviceScaleFactor: 1, mobile: true,
  }, sessionId);
}

async function evaluate<T>(expression: string): Promise<T> {
  const response = await client.send<{
    exceptionDetails?: unknown;
    result: {value: T};
  }>('Runtime.evaluate', {expression, returnByValue: true}, sessionId);
  assert.equal(response.exceptionDetails, undefined, JSON.stringify(response.exceptionDetails));
  return response.result.value;
}

async function waitUntil(expression: string) {
  const startedAt = performance.now();
  while (performance.now() - startedAt < 15_000) {
    if (await evaluate<boolean>(expression)) return;
    await wait(25);
  }
  throw new Error(`Reader condition timed out: ${expression}`);
}

function wait(durationMs: number) {
  return new Promise((resolve) => setTimeout(resolve, durationMs));
}
