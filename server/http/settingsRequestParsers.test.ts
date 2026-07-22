import assert from 'node:assert/strict';
import test from 'node:test';

import {
  parseMangaReaderAppearanceSettingsInput,
  parsePluginSettingsInput,
  parseReaderAppearanceSettingsInput,
  parseReaderCacheSettingsInput,
  parseReaderSelectionMenuSettingsInput,
} from './settingsRequestParsers.js';

test('parses reader appearance settings input across every margin group', () => {
  const pageTurnMargins = {
    bottom: 4,
    horizontalLocked: true,
    left: 1.5,
    right: 1.5,
    top: 4,
    verticalLocked: true,
  };

  assert.equal(parseReaderAppearanceSettingsInput({
    backgroundColor: 'warm',
    contentWidth: 42,
    doubleClickFullscreenMode: true,
    fontFamily: 'serif',
    fontSize: 18,
    horizontalPageTurnMargins: pageTurnMargins,
    horizontalScrollMargins: {left: 1.5, locked: true, right: 1.5},
    letterSpacing: 0,
    lineHeight: 1.75,
    paragraphSpacing: 0,
    readingDirection: 'horizontal',
    readingMode: 'scroll',
    textColor: 'primary',
    verticalPageTurnMargins: pageTurnMargins,
    verticalScrollMargins: {bottom: 4, locked: true, top: 4},
  }).success, true);
  assert.equal(parseReaderAppearanceSettingsInput({
    backgroundColor: 'warm',
    contentWidth: 42,
    doubleClickFullscreenMode: true,
    fontFamily: 'serif',
    fontSize: 18,
    horizontalPageTurnMargins: pageTurnMargins,
    horizontalScrollMargins: {left: 1.5, locked: true, right: 1.5},
    letterSpacing: 0,
    lineHeight: 1.75,
    paragraphSpacing: -0.25,
    readingDirection: 'horizontal',
    readingMode: 'scroll',
    textColor: 'primary',
    verticalPageTurnMargins: pageTurnMargins,
    verticalScrollMargins: {bottom: 4, locked: true, top: 4},
  }).success, false);
  assert.equal(parseReaderAppearanceSettingsInput({
    backgroundColor: 'warm',
    contentWidth: 20,
  }).success, false);
});

test('validates reader menu and plugin settings request boundaries', () => {
  assert.deepEqual(parseReaderSelectionMenuSettingsInput({
    actions: [
      {enabled: true, id: 'copy'},
      {enabled: false, id: 'translate'},
    ],
    chatGptPrompt: 'Explain this text.',
  }), {
    success: true,
    data: {
      actions: [
        {enabled: true, id: 'copy'},
        {enabled: false, id: 'translate'},
      ],
      chatGptPrompt: 'Explain this text.',
    },
  });
  assert.equal(parseReaderSelectionMenuSettingsInput({
    actions: [{enabled: false, id: 'copy'}],
    chatGptPrompt: '',
  }).success, false);
  assert.equal(parseReaderSelectionMenuSettingsInput({
    actions: [
      {enabled: true, id: 'copy'},
      {enabled: true, id: 'copy'},
    ],
    chatGptPrompt: '',
  }).success, false);
  assert.deepEqual(parsePluginSettingsInput({enabledPluginIds: ['local-epub']}), {
    success: true,
    data: {enabledPluginIds: ['local-epub']},
  });
  assert.equal(parsePluginSettingsInput({enabledPluginIds: ['local-epub', 2]}).success, false);
});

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
