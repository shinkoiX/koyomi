import assert from 'node:assert/strict';
import test from 'node:test';

import {renderBrowserEpubChapterParagraphs} from './epubChapterRenderer';

const render = (markup: string, resourceUrls = new Map<string, string>()) => renderBrowserEpubChapterParagraphs({
  chapterIdByTarget: new Map(),
  documentPath: 'OEBPS/text/p-001.xhtml',
  markup,
  resourceUrls,
});

test('keeps the book markup and ancestor chain in every paragraph', () => {
  const paragraphs = render(`<html xmlns="http://www.w3.org/1999/xhtml" class="vrtl"><body class="p-text"><div class="main"><p class="indent" style="text-indent: 1em; color: red">本文<span class="tcy">12</span></p></div>
  </body></html>`);

  assert.match(paragraphs[0], /data-epub-document="[a-z0-9]+"/);
  assert.deepEqual(paragraphs.map((paragraph) => paragraph.replace(/ data-epub-document="[^"]*"/g, '')), [
    [
      '<span class="reader-epub-root reader-epub-ancestor vrtl" data-epub-tag="html">',
      '<span class="reader-epub-ancestor p-text" data-epub-tag="body">',
      '<span class="reader-epub-ancestor main" data-epub-tag="div">',
      '<span class="reader-epub-block indent" data-epub-tag="p" style="text-indent: 1em">',
      '本文<span class="tcy" data-epub-tag="span">12</span>',
      '</span></span></span></span>',
    ].join(''),
  ]);
});

test('keeps the heading marker around headings', () => {
  const [heading] = render('<html><body><h1 class="title">第一章</h1></body></html>');

  assert.match(heading, /^<span class="reader-heading-source" data-reader-heading-level="1"><span class="reader-epub-root/);
  assert.match(heading, /data-epub-tag="h1">第一章<\/span>/);
});

test('leaves illustration-only paragraphs in the Koyomi image layout', () => {
  const [image] = render(
    '<html><body><p class="pic"><img src="../image/i-001.jpg" class="fit"/></p></body></html>',
    new Map([['OEBPS/image/i-001.jpg', 'blob:image']]),
  );

  assert.match(image, /^<img src="blob:image" alt="" class="reader-image-block fit" data-epub-tag="img"[^>]* \/>$/);
  assert.match(image, /data-epub-document="[a-z0-9]+"/);
});

test('wraps unknown inline elements so book selectors still match them', () => {
  const [paragraph] = render('<html><body><p>a<q class="quote">b</q></p></body></html>');

  assert.match(paragraph, /a<span class="quote" data-epub-tag="q">b<\/span>/);
});

test('attaches empty id anchors to the next paragraph', () => {
  const paragraphs = render('<html><body><a id="p1"></a><p>First</p><p>Second</p></body></html>');

  assert.equal(paragraphs.length, 2);
  assert.match(paragraphs[0], /<span id="p1" class="reader-anchor-target"><\/span>First/);
});
