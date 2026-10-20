import assert from 'node:assert/strict';
import test from 'node:test';

import {rewriteBookSelector, scopeBookSelectorList} from './epubBookSelectors.js';

test('rewrites type selectors to the preserved tag attribute', () => {
  assert.equal(rewriteBookSelector('p'), '[data-epub-tag="p"]');
  assert.equal(rewriteBookSelector('div.main > P.calibre'), '[data-epub-tag="div"].main > [data-epub-tag="p"].calibre');
  assert.equal(rewriteBookSelector('html body h1'), '[data-epub-tag="html"] [data-epub-tag="body"] [data-epub-tag="h1"]');
  assert.equal(rewriteBookSelector(':root .x'), '[data-epub-tag="html"] .x');
  assert.equal(rewriteBookSelector('span:not(em, .y)'), '[data-epub-tag="span"]:not([data-epub-tag="em"], .y)');
});

test('keeps classes, ids, attributes, and pseudo-elements intact', () => {
  assert.equal(rewriteBookSelector('.gfont'), '.gfont');
  assert.equal(rewriteBookSelector('#id-1 [class~="tcy"]'), '#id-1 [class~="tcy"]');
  assert.equal(rewriteBookSelector('p::first-letter'), '[data-epub-tag="p"]::first-letter');
  assert.equal(rewriteBookSelector('*'), '*');
});

test('drops selectors that depend on sibling position', () => {
  assert.equal(rewriteBookSelector('p + p'), null);
  assert.equal(rewriteBookSelector('h1 ~ p'), null);
  assert.equal(rewriteBookSelector('p:first-child'), null);
  assert.equal(rewriteBookSelector('li:nth-child(2n+1)'), null);
});

test('scopes each selector in a list and skips unsupported ones', () => {
  assert.equal(
    scopeBookSelectorList('h1, p + p, .tcy'),
    '.reader-content [data-epub-tag="h1"], .reader-content .tcy',
  );
  assert.equal(scopeBookSelectorList('p:first-child'), null);
});
