import assert from 'node:assert/strict';
import test from 'node:test';

import {rewriteBookSelector, scopeBookSelectors} from './epubBookSelectors.js';

const typeSelector = (tag: string) => `:is(:where([data-epub-tag="${tag}"]), span:not(*))`;

test('preserves type and ID specificity while matching generated attributes', () => {
  assert.equal(rewriteBookSelector('p'), typeSelector('p'));
  assert.equal(rewriteBookSelector('div.main > P.calibre'), `${typeSelector('div')}.main> ${typeSelector('p')}.calibre`);
  assert.equal(rewriteBookSelector('#lead'), ':is(:where([data-epub-id="lead"]), #_:not(*))');
  assert.equal(rewriteBookSelector(':root .x'), '[data-epub-tag="html"] .x');
});

test('rewrites selector arguments but preserves language and direction arguments', () => {
  assert.equal(rewriteBookSelector('p:lang(ja)'), `${typeSelector('p')}:lang(ja)`);
  assert.equal(rewriteBookSelector(':dir(rtl)'), ':dir(rtl)');
  assert.equal(rewriteBookSelector('span:not(em, .y)'), `${typeSelector('span')}:not(${typeSelector('em')}, .y)`);
  assert.equal(rewriteBookSelector('[epub|type~="title"]'), '[data-epub-attr-epub--type~="title"]');
});

test('drops positional selectors and isolates invalid members of a selector list', () => {
  for (const selector of ['p + p', 'h1 ~ p', 'p:first-child', 'li:nth-child(2n+1)']) {
    assert.equal(rewriteBookSelector(selector), null);
  }
  assert.equal(scopeBookSelectors('h1, p + p, :broken(, .x', 'book.xhtml').length, 1);
  assert.equal(scopeBookSelectors('h1, p:lang(ja)', 'book.xhtml').length, 2);
});

test('guards the target book element before its pseudo-element without adding specificity', () => {
  const [selector] = scopeBookSelectors('p::first-letter', 'OEBPS/one.xhtml');
  assert.match(selector, /:where\(\[data-epub-document="OEBPS%2Fone.xhtml"\], .*\)::first-letter$/);
  const [display] = scopeBookSelectors('*', 'one.xhtml', 'exclude');
  assert.match(display, /:where\(:not\(\.reader-epub-ancestor\)\)$/);
});
