import assert from 'node:assert/strict';
import test from 'node:test';

import {extractParagraphsFromMarkup} from './epubChapterHtml.js';

test('preserves sanitized direct typography on inline and paragraph content', () => {
  const paragraphs = extractParagraphsFromMarkup(
    'book-1',
    'text/chapter.xhtml',
    `
      <html xmlns="http://www.w3.org/1999/xhtml">
        <body>
          <p style="font-size: 1.2em; transform: rotate(1turn)">
            <span style="font-style: italic; color: red">Styled text</span>
          </p>
        </body>
      </html>
    `,
    new Map(),
    'revision-1',
  );

  assert.equal(paragraphs.length, 1);
  assert.match(paragraphs[0] ?? '', /data-epub-tag="p" style="font-size: 1\.2em">/);
  assert.match(paragraphs[0] ?? '', /<span data-epub-tag="span" style="font-style: italic">Styled text<\/span>/);
  assert.doesNotMatch(paragraphs[0] ?? '', /transform:|color:/);
});

test('preserves stable image dimensions for client pagination', () => {
  const paragraphs = extractParagraphsFromMarkup(
    'book-1',
    'text/chapter.xhtml',
    `
      <html xmlns="http://www.w3.org/1999/xhtml">
        <body><p><img src="../images/scene.jpeg" width="320" height="180" class="fit"/></p></body>
      </html>
    `,
    new Map(),
    'revision-1',
  );

  assert.match(
    paragraphs[0] ?? '',
    /<img src="[^"]+" alt="" width="320" height="180" class="reader-image-block[^"]*"[^>]*\/>/,
  );
});

test('preserves br-only paragraphs and consecutive inline line breaks', () => {
  const paragraphs = extractParagraphsFromMarkup(
    'book-1',
    'text/chapter.xhtml',
    `
      <html xmlns="http://www.w3.org/1999/xhtml">
        <body>
          <p><br /></p>
          <p><br /><br /></p>
          <p>Before<br /><br />After</p>
        </body>
      </html>
    `,
    new Map(),
    'revision-1',
  );

  assert.deepEqual(paragraphs.map(readBlockContent), [
    '<br />',
    '<br /><br />',
    'Before<br /><br />After',
  ]);
});

function readBlockContent(paragraph: string) {
  return /<span class="reader-epub-block"[^>]*>([\s\S]*?)<\/span><\/span>/.exec(paragraph)?.[1] ?? paragraph;
}
