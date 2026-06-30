import assert from 'node:assert/strict';
import test from 'node:test';

import {parseMangaReaderAppearanceSettingsInput} from './settingsRequestParsers.js';

test('parses manga reader appearance settings input', () => {
  assert.deepEqual(parseMangaReaderAppearanceSettingsInput({
    backgroundColor: 'gray',
    pageScale: 125,
    pageTurnDirection: 'leftToRight',
    readingMode: 'scroll',
  }), {
    success: true,
    data: {
      backgroundColor: 'gray',
      pageScale: 125,
      pageTurnDirection: 'leftToRight',
      readingMode: 'scroll',
    },
  });
});

test('rejects invalid manga reader appearance settings input', () => {
  assert.equal(parseMangaReaderAppearanceSettingsInput(null).success, false);
  assert.equal(parseMangaReaderAppearanceSettingsInput({
    backgroundColor: 'light',
    pageScale: 100,
    pageTurnDirection: 'rightToLeft',
    readingMode: 'pageTurn',
  }).success, false);
  assert.equal(parseMangaReaderAppearanceSettingsInput({
    backgroundColor: 'black',
    pageScale: 55,
    pageTurnDirection: 'rightToLeft',
    readingMode: 'pageTurn',
  }).success, false);
  assert.equal(parseMangaReaderAppearanceSettingsInput({
    backgroundColor: 'black',
    pageScale: 165,
    pageTurnDirection: 'rightToLeft',
    readingMode: 'pageTurn',
  }).success, false);
  assert.equal(parseMangaReaderAppearanceSettingsInput({
    backgroundColor: 'black',
    pageScale: 100,
    pageTurnDirection: 'topToBottom',
    readingMode: 'pageTurn',
  }).success, false);
  assert.equal(parseMangaReaderAppearanceSettingsInput({
    backgroundColor: 'black',
    pageScale: 100,
    pageTurnDirection: 'rightToLeft',
    readingMode: 'grid',
  }).success, false);
});
