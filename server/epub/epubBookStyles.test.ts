import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';

import JSZip from 'jszip';

import {readEpubReaderDocument} from './epubChapterReader.js';

// samples/book-styles.epub is built by `npm run sample:epub` from samples/book-styles.
const samplePath = path.resolve(import.meta.dirname, '../../samples/book-styles.epub');

test('reads the sample book with styled paragraphs and a scoped stylesheet', async () => {
  const zip = await JSZip.loadAsync(await readFile(samplePath));
  const {bookStylesheet, chapters} = await readEpubReaderDocument('book-1', zip, 'Reading with Book Styles', 'v1');

  assert.ok(chapters.length >= 7);

  const tategaki = chapters.find((chapter) => chapter.title.includes('縦書き'));
  assert.ok(tategaki);
  assert.match(tategaki.paragraphs.join(''), /<span class="tcy" data-epub-tag="span">23<\/span>/);
  assert.match(tategaki.paragraphs.join(''), /class="reader-epub-block jisage-2" data-epub-tag="p"/);

  assert.match(bookStylesheet, /\.reader-content \[data-epub-tag="h1"\]\.chapter-title \{[^}]*text-align: center/);
  assert.match(bookStylesheet, /\.reader-content \.tcy \{[^}]*text-combine-upright: all/);
  assert.doesNotMatch(bookStylesheet, /color: #c0392b|line-height: 3|position: absolute|40px/);
  assert.doesNotMatch(bookStylesheet, /\+ \[data-epub-tag/);
});

test('keeps only the allowed part of inline book styles', async () => {
  const zip = new JSZip();
  zip.file('META-INF/container.xml', '<?xml version="1.0"?><container xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>');
  zip.file('OEBPS/content.opf', '<?xml version="1.0"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0"><metadata/><manifest><item id="c1" href="c1.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="c1"/></spine></package>');
  zip.file('OEBPS/c1.xhtml', '<html xmlns="http://www.w3.org/1999/xhtml"><head><title>One</title></head><body><p style="text-indent: 3em; color: red; text-emphasis-style: sesame">Text</p></body></html>');

  const {chapters} = await readEpubReaderDocument('book-2', zip, 'Fallback', 'v1');
  const [paragraph] = chapters[0].paragraphs;

  assert.match(paragraph, /style="text-indent: 3em; text-emphasis-style: sesame"/);
  assert.doesNotMatch(paragraph, /color: red/);
});

test('keeps empty id anchors attached to the next paragraph', async () => {
  const zip = new JSZip();
  zip.file('META-INF/container.xml', '<?xml version="1.0"?><container xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>');
  zip.file('OEBPS/content.opf', '<?xml version="1.0"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0"><metadata/><manifest><item id="c1" href="c1.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="c1"/></spine></package>');
  zip.file('OEBPS/c1.xhtml', '<html xmlns="http://www.w3.org/1999/xhtml"><head><title>One</title></head><body><a id="p1"></a><p>First</p><p>Second</p></body></html>');

  const {chapters} = await readEpubReaderDocument('book-3', zip, 'Fallback', 'v1');

  assert.equal(chapters[0].paragraphs.length, 2);
  assert.match(chapters[0].paragraphs[0], /<span id="p1" class="reader-anchor-target"><\/span>First/);
});
