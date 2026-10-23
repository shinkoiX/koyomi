import assert from 'node:assert/strict';
import test from 'node:test';

import {buildEpubBookStylesheet} from './epubBookStylesheet.js';
import {bookStyleScopeId} from './epubBookStyleIdentity.js';

const document = (path: string, head: string) => ({path, markup: `<html><head>${head}</head><body/></html>`});

test('expands recursive imports in order, breaks cycles, and resolves font paths at their source', async () => {
  const files = new Map([
    ['styles/main.css', '@import "nested/standard.css"; p { text-indent: 0 }'],
    ['styles/nested/standard.css', '@import "../main.css"; .start-2em { text-indent: 2em } .tcy { -epub-text-combine: horizontal } @font-face { font-family: Glyph; src: url("../../fonts/glyph.woff2"), url("https://example.invalid/font.woff2"), local(Glyph) }'],
  ]);
  const {css, embeddedFontFamilies} = await buildEpubBookStylesheet({
    documents: [document('chapter.xhtml', '<link rel="stylesheet" href="styles/main.css"/>')],
    readStylesheet: async (path) => files.get(path) ?? null,
    resolveResourceUrl: (path) => path === 'fonts/glyph.woff2' ? '/api/books/book/resource?path=fonts%2Fglyph.woff2' : null,
  });
  assert.match(css, /\.start-2em[^\n]*text-indent: 2em/);
  assert.match(css, /\.tcy[^\n]*text-combine-upright: all/);
  assert.ok(css.indexOf('text-indent: 2em') < css.indexOf('text-indent: 0; }', css.indexOf('text-indent: 2em')));
  assert.match(css, /url\("\/api\/books\/book\/resource\?path=fonts%2Fglyph.woff2"\)/);
  assert.doesNotMatch(css, /example\.invalid|local\(|@import/);
  assert.ok(embeddedFontFamilies.has('glyph'));
});

test('keeps document ownership and stylesheet order without leaking chapter rules', async () => {
  const {css} = await buildEpubBookStylesheet({
    documents: [document('one.xhtml', '<style>p {text-align:left}</style>'), document('two.xhtml', '<style>p {text-align:right}</style>')],
    readStylesheet: async () => null,
    resolveResourceUrl: () => null,
  });
  const left = css.split('\n').find((rule) => rule.includes('text-align: left'))!;
  const right = css.split('\n').find((rule) => rule.includes('text-align: right'))!;
  const firstScope = /data-epub-document="([^"]+)"/.exec(left)?.[1];
  const secondScope = /data-epub-document="([^"]+)"/.exec(right)?.[1];
  assert.ok(firstScope && secondScope);
  assert.notEqual(firstScope, secondScope);
});

test('shares identical stylesheet cascades across chapters without growing every selector', async () => {
  const first = document('one.xhtml', '<link rel="stylesheet" href="shared.css"/>');
  const second = document('two.xhtml', '<link rel="stylesheet" href="shared.css"/>');
  assert.equal(bookStyleScopeId(first.path, first.markup), bookStyleScopeId(second.path, second.markup));
  const {css} = await buildEpubBookStylesheet({
    documents: [first, second], readStylesheet: async () => 'p{text-indent:2em}', resolveResourceUrl: () => null,
  });
  assert.equal(css.split('\n').filter((rule) => rule.includes('text-indent: 2em')).length, 1);
});

test('keeps hidden ancestors, prevents new ancestor boxes, and filters full shorthands consistently', async () => {
  const {css} = await buildEpubBookStylesheet({
    documents: [document('one.xhtml', '<style>.calibre{display:block;margin:0 5pt}.hidden{display:none}h1,p:lang(ja){font-style:italic}</style>')],
    readStylesheet: async () => null, resolveResourceUrl: () => null,
  });
  assert.match(css, /\.calibre[^\n]*:where\(:not\(\.reader-epub-ancestor\)\)[^\n]*display: block/);
  const hidden = css.split('\n').find((rule) => rule.includes('.hidden') && rule.includes(':where(.reader-epub-ancestor)'))!;
  assert.match(hidden, /display: none/);
  assert.doesNotMatch(hidden, /:not\(\.reader-epub-ancestor\)/);
  assert.doesNotMatch(css, /5pt|margin-top/);
  assert.equal(css.split('\n').filter((rule) => rule.includes('font-style: italic')).length, 2);
});

test('filters nested font faces and retains media conditions on imported rules', async () => {
  const {css} = await buildEpubBookStylesheet({
    documents: [document('one.xhtml', '<style>@import "print.css" layer(book) supports(display: block) print; @media screen {@font-face{font-family:Remote;src:url(https://example.invalid/font.woff2)}}</style>')],
    readStylesheet: async () => '.print{text-indent:2em}', resolveResourceUrl: () => null,
  });
  assert.match(css, /@media print/);
  assert.match(css, /@layer book/);
  assert.match(css, /@supports \(display: block\)/);
  assert.doesNotMatch(css, /Remote|example\.invalid/);
});
