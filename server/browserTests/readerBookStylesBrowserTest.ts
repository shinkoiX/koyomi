import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import type {AddressInfo} from 'node:net';

import express from 'express';
import JSZip from 'jszip';
import {build} from 'vite';
import react from '@vitejs/plugin-react';

import {launchChromeDevTools} from '../benchmarks/chromeDevToolsClient.js';
import {bookStyleBaseCss} from '../../shared/epubBookStyles/epubBookStyleMarkup.js';
import {evaluate, navigate, waitForExpression} from './readerSelectionBrowserInput.js';

const repository = path.resolve(import.meta.dirname, '../..');
const output = path.join(repository, 'build/reader-book-styles-harness');
await build({
  configFile: false, root: path.join(import.meta.dirname, 'bookStylesHarness'), plugins: [react()],
  resolve: {alias: {'@': path.join(repository, 'src'), '@shared': path.join(repository, 'shared')}},
  build: {outDir: output, emptyOutDir: true}, logLevel: 'error',
});
const font = await readFile(path.join(import.meta.dirname, 'fixtures/reader-test-wide.woff2'));
const app = express();
let releaseFont = () => {};
let fontReady = Promise.resolve();
app.get('/test-font.woff2', async (_request, response) => {
  await fontReady;
  response.type('font/woff2').send(font);
});
app.use(express.static(output));
const server = app.listen(0, '127.0.0.1');
await new Promise<void>((resolve) => server.once('listening', resolve));
const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
const chrome = await launchChromeDevTools();
const {client} = chrome;
try {
  const {targetId} = await client.send<{targetId: string}>('Target.createTarget', {url: 'about:blank'});
  const {sessionId} = await client.send<{sessionId: string}>('Target.attachToTarget', {targetId, flatten: true});
  await client.send('Page.enable', {}, sessionId);
  await navigate(client, sessionId, url);
  await waitForExpression(client, sessionId, 'typeof window.loadBookStyleFixture === "function"');
  for (const flow of ['horizontal', 'vertical']) {
    fontReady = new Promise<void>((resolve) => { releaseFont = resolve; });
    const css = `@font-face{font-family:ReaderWide${flow};src:url("/test-font.woff2?flow=${flow}");font-display:swap}`
      + bookStyleBaseCss + `.reader-content .reader-epub-block{font-family:ReaderWide${flow}}`;
    const paragraphs = Array.from({length: 6}, () => '<span class="reader-epub-root reader-epub-ancestor">'
      + `<span class="reader-epub-block">${'iiii iiii iiii iiii iiii '.repeat(20)}</span></span>`);
    await evaluate(client, sessionId, `window.loadBookStyleFixture(${JSON.stringify({css, paragraphs, flow})})`);
    await waitForExpression(client, sessionId, 'document.fonts.status === "loading" && document.getElementById("reader-result").dataset.complete === "true"');
    const initial = await evaluate<number>(client, sessionId, 'Number(document.getElementById("reader-result").dataset.pageCount)');
    releaseFont();
    await waitForExpression(client, sessionId, `document.fonts.status === "loaded" && document.getElementById("reader-result").dataset.complete === "true" && Number(document.getElementById("reader-result").dataset.pageCount)>${initial}`);
    const bounds = await evaluate<{width: number; height: number; scrollWidth: number; scrollHeight: number}>(client, sessionId, `(() => {
      const el=document.getElementById('reader-result');
      return {width:el.clientWidth,height:el.clientHeight,scrollWidth:el.scrollWidth,scrollHeight:el.scrollHeight};
    })()`);
    assert.ok(bounds.scrollWidth <= bounds.width + 1 && bounds.scrollHeight <= bounds.height + 1, `${flow}: ${JSON.stringify(bounds)}`);
  }
  await evaluate(client, sessionId, `window.loadBookStyleFixture(${JSON.stringify({
    css: bookStyleBaseCss, paragraphs: ['Plain chapter text.'], flow: 'horizontal',
  })})`);
  await waitForExpression(client, sessionId, 'document.getElementById("reader-result").textContent.includes("Plain chapter text.")');
  assert.equal(await evaluate(client, sessionId, 'getComputedStyle(document.querySelector(".reader-chapter-heading")).display'), 'none');
  await evaluate(client, sessionId, `window.loadBookStyleFixture(${JSON.stringify({
    css: bookStyleBaseCss, flow: 'horizontal', paragraphs: [
      '<span class="reader-heading-source" data-reader-heading-level="1"><img class="reader-image-block" width="10" height="10" src="data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%2210%22 height=%2210%22/%3E"></span>',
    ],
  })})`);
  await waitForExpression(client, sessionId, 'document.querySelector("#reader-result h2[data-reader-paragraph-index] img") !== null');
  assert.notEqual(await evaluate(client, sessionId, 'getComputedStyle(document.querySelector("#reader-result h2[data-reader-paragraph-index]")).display'), 'none');
  const zip = new JSZip();
  zip.file('META-INF/container.xml', '<container><rootfiles><rootfile full-path="content.opf"/></rootfiles></container>');
  zip.file('content.opf', '<package><manifest><item id="one" href="one.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="one"/></spine></package>');
  zip.file('one.xhtml', '<html><head><link rel="stylesheet" href="styles/main.css"/></head><body><p class="indent">Text</p></body></html>');
  zip.file('styles/main.css', '@import "nested.css"; .indent{margin:0 5pt}');
  zip.file('styles/nested.css', '.indent{text-indent:2em}');
  const base64 = await zip.generateAsync({type: 'base64'});
  await evaluate(client, sessionId, `window.parseBookStyleFixture(${JSON.stringify(base64)}).then(css=>{window.parsedBookStyleFixture=css})`);
  await waitForExpression(client, sessionId, 'typeof window.parsedBookStyleFixture === "string"');
  const css = await evaluate<string>(client, sessionId, 'window.parsedBookStyleFixture');
  assert.match(css, /text-indent: 2em/);
  assert.doesNotMatch(css, /5pt|margin-top/);
  console.log('Passed web reader font repagination in both writing directions and browser EPUB import/filtering.');
} finally {
  releaseFont();
  await chrome.close();
  server.closeAllConnections();
  await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
}
