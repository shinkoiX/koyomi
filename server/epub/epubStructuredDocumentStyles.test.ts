import assert from 'node:assert/strict';
import test from 'node:test';

import JSZip from 'jszip';

import {extractParagraphsFromMarkup} from './epubChapterHtml.js';
import {createStructuredEpubStyleResolver} from './epubStructuredDocumentStyles.js';

test('resolves linked and imported EPUB typography through the original document selectors', async () => {
  const zip = new JSZip();
  zip.file('styles/base.css', `
    span { font-weight: 300; }
    .voice { font-family: sans-serif-ja, sans-serif; }
  `);
  zip.file('styles/chapter.css', `
    @import "base.css";
    .voice {
      color: red;
      font-size: 1.29167em;
      font-weight: 500;
      position: fixed;
    }
    p .emphasis { -webkit-text-emphasis-style: filled sesame; }
    .tcy { -webkit-text-combine: horizontal; }
    @media print { .voice { font-style: italic; } }
  `);
  const source = `
    <html xmlns="http://www.w3.org/1999/xhtml">
      <head><link rel="stylesheet" href="../styles/chapter.css"/></head>
      <body>
        <p><span class="voice" style="font-weight: 600">Different voice</span></p>
        <p><span class="emphasis">Important words</span></p>
        <p><span class="tcy">!?</span></p>
        <div class="voice"><p>Inherited voice</p></div>
      </body>
    </html>
  `;
  const resolveStyles = createStructuredEpubStyleResolver(zip);
  const resolvedMarkup = await resolveStyles('text/chapter.xhtml', source);
  const paragraphs = extractParagraphsFromMarkup(
    'book-1',
    'text/chapter.xhtml',
    resolvedMarkup,
    new Map(),
    'revision-1',
  );

  assert.match(
    paragraphs[0] ?? '',
    /style="font-weight: 300; font-family: sans-serif-ja, sans-serif; font-size: 1\.29167em; font-weight: 500; font-weight: 600"/,
  );
  assert.match(paragraphs[1] ?? '', /text-emphasis-style: filled sesame/);
  assert.match(paragraphs[2] ?? '', /text-combine-upright: all/);
  assert.match(paragraphs[3] ?? '', /font-family: sans-serif-ja, sans-serif/);
  assert.doesNotMatch(paragraphs.join(' '), /color:|position:|font-style: italic/);
});

test('honors selector specificity and important declarations before emitting inline styles', async () => {
  const zip = new JSZip();
  zip.file('chapter.css', `
    #voice { font-weight: 700; }
    span { font-weight: 200; }
    .voice { font-weight: 800 !important; }
  `);
  const resolveStyles = createStructuredEpubStyleResolver(zip);
  const resolvedMarkup = await resolveStyles('chapter.xhtml', `
    <html xmlns="http://www.w3.org/1999/xhtml">
      <head><link rel="stylesheet" href="chapter.css"/></head>
      <body><p><span class="voice" id="voice">Voice</span></p></body>
    </html>
  `);
  const style = resolvedMarkup.match(/<span[^>]*style="([^"]+)"/)?.[1] ?? '';

  assert.ok(style.indexOf('font-weight: 200') < style.indexOf('font-weight: 700'));
  assert.ok(style.indexOf('font-weight: 700') < style.indexOf('font-weight: 800'));
});
