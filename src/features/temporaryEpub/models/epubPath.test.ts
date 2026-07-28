import assert from 'node:assert/strict';
import test from 'node:test';

import {
  normalizeEpubPath,
  resolveEpubHref,
  splitEpubHref,
} from './epubPath';

test('resolves relative EPUB paths without allowing traversal above the archive root', () => {
  assert.equal(normalizeEpubPath('/OEBPS/./text/../chapter.xhtml'), 'OEBPS/chapter.xhtml');
  assert.equal(
    resolveEpubHref('OEBPS/text/chapter.xhtml', '../images/cover.jpg#image'),
    'OEBPS/images/cover.jpg',
  );
  assert.throws(() => normalizeEpubPath('../../outside.xhtml'), /Unsafe EPUB path/);
});

test('keeps decoded EPUB link fragments separate from their paths', () => {
  assert.deepEqual(splitEpubHref('chapter%202.xhtml#note%201'), {
    fragment: 'note 1',
    path: 'chapter 2.xhtml',
  });
});
