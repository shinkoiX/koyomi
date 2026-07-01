import assert from 'node:assert/strict';
import test from 'node:test';

import {
  parseMangaReaderAppearanceSettingsInput,
  parseReaderCacheSettingsInput,
} from './settingsRequestParsers.js';

test('parses manga reader appearance settings input', () => {
  assert.deepEqual(parseMangaReaderAppearanceSettingsInput({
    backgroundColor: 'gray',
    doubleClickFullscreenMode: false,
    doublePageIncludesCover: true,
    pageLayoutMode: 'single',
    pageScale: 125,
    pageTurnDirection: 'leftToRight',
    readingMode: 'scroll',
  }), {
    success: true,
    data: {
      backgroundColor: 'gray',
      doubleClickFullscreenMode: false,
      doublePageIncludesCover: true,
      pageLayoutMode: 'single',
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
    doubleClickFullscreenMode: true,
    doublePageIncludesCover: false,
    pageLayoutMode: 'adaptive',
    pageScale: 100,
    pageTurnDirection: 'rightToLeft',
    readingMode: 'pageTurn',
  }).success, false);
  assert.equal(parseMangaReaderAppearanceSettingsInput({
    backgroundColor: 'black',
    doubleClickFullscreenMode: true,
    doublePageIncludesCover: false,
    pageLayoutMode: 'adaptive',
    pageScale: 55,
    pageTurnDirection: 'rightToLeft',
    readingMode: 'pageTurn',
  }).success, false);
  assert.equal(parseMangaReaderAppearanceSettingsInput({
    backgroundColor: 'black',
    doubleClickFullscreenMode: true,
    doublePageIncludesCover: false,
    pageLayoutMode: 'adaptive',
    pageScale: 165,
    pageTurnDirection: 'rightToLeft',
    readingMode: 'pageTurn',
  }).success, false);
  assert.equal(parseMangaReaderAppearanceSettingsInput({
    backgroundColor: 'black',
    doubleClickFullscreenMode: true,
    doublePageIncludesCover: false,
    pageLayoutMode: 'grid',
    pageScale: 100,
    pageTurnDirection: 'rightToLeft',
    readingMode: 'pageTurn',
  }).success, false);
  assert.equal(parseMangaReaderAppearanceSettingsInput({
    backgroundColor: 'black',
    doubleClickFullscreenMode: true,
    doublePageIncludesCover: false,
    pageLayoutMode: 'adaptive',
    pageScale: 100,
    pageTurnDirection: 'topToBottom',
    readingMode: 'pageTurn',
  }).success, false);
  assert.equal(parseMangaReaderAppearanceSettingsInput({
    backgroundColor: 'black',
    doubleClickFullscreenMode: true,
    doublePageIncludesCover: false,
    pageLayoutMode: 'adaptive',
    pageScale: 100,
    pageTurnDirection: 'rightToLeft',
    readingMode: 'grid',
  }).success, false);
  assert.equal(parseMangaReaderAppearanceSettingsInput({
    backgroundColor: 'black',
    doubleClickFullscreenMode: 'yes',
    doublePageIncludesCover: false,
    pageLayoutMode: 'adaptive',
    pageScale: 100,
    pageTurnDirection: 'rightToLeft',
    readingMode: 'pageTurn',
  }).success, false);
  assert.equal(parseMangaReaderAppearanceSettingsInput({
    backgroundColor: 'black',
    doubleClickFullscreenMode: true,
    doublePageIncludesCover: 'yes',
    pageLayoutMode: 'adaptive',
    pageScale: 100,
    pageTurnDirection: 'rightToLeft',
    readingMode: 'pageTurn',
  }).success, false);
});

test('parses reader cache settings input', () => {
  assert.deepEqual(parseReaderCacheSettingsInput({
    imageCacheLimitMb: -1,
    textCacheLimitMb: 20,
    preloadAheadChapterCount: 10,
    preloadBehindChapterCount: 5,
    imageWarmAheadChapterCount: 4,
    imageKeepBehindChapterCount: 2,
    mangaPreloadAheadPageCount: 6,
    mangaKeepBehindPageCount: 2,
  }), {
    success: true,
    data: {
      imageCacheLimitMb: -1,
      textCacheLimitMb: 20,
      preloadAheadChapterCount: 10,
      preloadBehindChapterCount: 5,
      imageWarmAheadChapterCount: 4,
      imageKeepBehindChapterCount: 2,
      mangaPreloadAheadPageCount: 6,
      mangaKeepBehindPageCount: 2,
    },
  });
});

test('rejects invalid reader cache settings input', () => {
  const validSettings = {
    imageCacheLimitMb: -1,
    textCacheLimitMb: 20,
    preloadAheadChapterCount: 10,
    preloadBehindChapterCount: 5,
    imageWarmAheadChapterCount: 4,
    imageKeepBehindChapterCount: 2,
    mangaPreloadAheadPageCount: 6,
    mangaKeepBehindPageCount: 2,
  };

  assert.equal(parseReaderCacheSettingsInput(null).success, false);
  assert.equal(parseReaderCacheSettingsInput({
    ...validSettings,
    mangaPreloadAheadPageCount: -2,
  }).success, false);
  assert.equal(parseReaderCacheSettingsInput({
    ...validSettings,
    mangaKeepBehindPageCount: 1.5,
  }).success, false);
});
