import assert from 'node:assert/strict';
import test from 'node:test';

import {parseMangaPageIndex, parseMangaReaderOptions} from './mangaReaderRequestParsers.js';

test('parses manga reader defaults and explicit options', () => {
  assert.deepEqual(parseMangaReaderOptions({}), {
    success: true,
    data: {
      doublePageIncludesCover: false,
      pageLayout: 'original',
      pageTurnDirection: 'rightToLeft',
    },
  });
  assert.deepEqual(parseMangaReaderOptions({
    doublePageIncludesCover: 'true',
    pageLayout: 'double',
    pageTurnDirection: 'leftToRight',
  }), {
    success: true,
    data: {
      doublePageIncludesCover: true,
      pageLayout: 'double',
      pageTurnDirection: 'leftToRight',
    },
  });
});

test('rejects invalid manga reader options and page indexes', () => {
  assert.equal(parseMangaReaderOptions({pageLayout: 'adaptive'}).success, false);
  assert.equal(parseMangaReaderOptions({pageTurnDirection: 'vertical'}).success, false);
  assert.equal(parseMangaReaderOptions({doublePageIncludesCover: true}).success, false);
  assert.equal(parseMangaPageIndex(undefined), null);
  assert.equal(parseMangaPageIndex('-1'), null);
  assert.equal(parseMangaPageIndex('1.5'), null);
  assert.equal(parseMangaPageIndex('2'), 2);
});
