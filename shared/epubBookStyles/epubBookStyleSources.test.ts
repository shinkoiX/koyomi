import assert from 'node:assert/strict';
import test from 'node:test';

import {
  collectEpubDocumentStyleSources,
  mergeEpubBookStyleSources,
  rewriteEpubCssUrls,
} from './epubBookStyleSources.js';

test('collects linked and inline stylesheets from the document head in order', () => {
  const markup = `<html><head>
    <link rel="stylesheet" type="text/css" href="../style/book-style.css"/>
    <link rel="alternate stylesheet" href="../style/night.css"/>
    <style type="text/css"><![CDATA[ .tcy { text-combine-upright: all; } ]]></style>
    <link href="fixed.css" rel="stylesheet"/>
  </head><body><style>.ignored{}</style></body></html>`;

  assert.deepEqual(collectEpubDocumentStyleSources(markup, 'OEBPS/text/p-001.xhtml'), [
    {kind: 'link', path: 'OEBPS/style/book-style.css'},
    {basePath: 'OEBPS/text/p-001.xhtml', css: '.tcy { text-combine-upright: all; }', kind: 'inline'},
    {kind: 'link', path: 'OEBPS/text/fixed.css'},
  ]);
});

test('merges per-document stylesheet lists without repeats', () => {
  const shared = {kind: 'link', path: 'OEBPS/style/book.css'} as const;
  assert.deepEqual(
    mergeEpubBookStyleSources([[shared], [shared, {kind: 'link', path: 'OEBPS/style/extra.css'}]]),
    [shared, {kind: 'link', path: 'OEBPS/style/extra.css'}],
  );
});

test('resolves url() references against the stylesheet path', () => {
  const urls = new Map([['OEBPS/fonts/gaiji.woff', 'blob:font']]);
  assert.equal(
    rewriteEpubCssUrls('@font-face{src:url("../fonts/gaiji.woff") format("woff"), url(missing.ttf)}', 'OEBPS/style/book.css', (path) => urls.get(path) ?? null),
    '@font-face{src:url("blob:font") format("woff"), url(missing.ttf)}',
  );
});
