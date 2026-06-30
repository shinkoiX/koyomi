import assert from 'node:assert/strict';
import test from 'node:test';

import {parseMangaReaderAppearanceSettingsInput} from './settingsRequestParsers.js';

test('parses manga reader appearance settings input', () => {
  assert.deepEqual(parseMangaReaderAppearanceSettingsInput({
    backgroundColor: 'gray',
    pageScale: 125,
  }), {
    success: true,
    data: {
      backgroundColor: 'gray',
      pageScale: 125,
    },
  });
});

test('rejects invalid manga reader appearance settings input', () => {
  assert.equal(parseMangaReaderAppearanceSettingsInput(null).success, false);
  assert.equal(parseMangaReaderAppearanceSettingsInput({
    backgroundColor: 'light',
    pageScale: 100,
  }).success, false);
  assert.equal(parseMangaReaderAppearanceSettingsInput({
    backgroundColor: 'black',
    pageScale: 55,
  }).success, false);
  assert.equal(parseMangaReaderAppearanceSettingsInput({
    backgroundColor: 'black',
    pageScale: 165,
  }).success, false);
});
