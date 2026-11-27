import assert from 'node:assert/strict';
import test from 'node:test';

import {
  parseReaderTranslationInput,
  parseTranslationSettingsInput,
} from './translationRequest.js';

test('parses translation model lists and per-request models', () => {
  assert.deepEqual(parseTranslationSettingsInput({
    baseUrl: 'https://api.example/v1',
    defaultModel: 'gpt-default',
    models: ['gpt-default', 'gpt-fast'],
    provider: 'openai',
    targetLang: 'ZH',
  }), {
    data: {
      apiKey: undefined,
      baseUrl: 'https://api.example/v1',
      defaultModel: 'gpt-default',
      models: ['gpt-default', 'gpt-fast'],
      provider: 'openai',
      targetLang: 'ZH',
    },
    success: true,
  });

  assert.deepEqual(parseTranslationSettingsInput({
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    defaultModel: 'gemini-2.5-flash',
    models: ['gemini-2.5-flash'],
    provider: 'gemini',
    targetLang: 'ZH',
  }), {
    data: {
      apiKey: undefined,
      baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
      defaultModel: 'gemini-2.5-flash',
      models: ['gemini-2.5-flash'],
      provider: 'gemini',
      targetLang: 'ZH',
    },
    success: true,
  });

  assert.deepEqual(parseReaderTranslationInput({
    model: 'gpt-fast',
    selectedText: 'Hello',
  }), {
    data: {
      bookId: undefined,
      mangaImage: undefined,
      model: 'gpt-fast',
      prompt: undefined,
      selectedText: 'Hello',
    },
    success: true,
  });
});

test('rejects invalid translation model list shapes', () => {
  assert.deepEqual(parseTranslationSettingsInput({
    baseUrl: 'https://api.example/v1',
    defaultModel: 'gpt-default',
    models: 'gpt-default',
    provider: 'openai',
    targetLang: 'ZH',
  }), {
    error: 'Translation models must be an array of strings.',
    success: false,
  });
});

test('parses manga image translation requests', () => {
  assert.deepEqual(parseReaderTranslationInput({
    bookId: 'book-1',
    mangaImage: {
      doublePageIncludesCover: true,
      pageIndex: 4,
      pageLayout: 'double',
      pageTurnDirection: 'rightToLeft',
      volumeId: 'volume-1',
    },
    prompt: 'Translate the manga text.',
    selectedText: '',
  }), {
    data: {
      bookId: 'book-1',
      mangaImage: {
        doublePageIncludesCover: true,
        pageIndex: 4,
        pageLayout: 'double',
        pageTurnDirection: 'rightToLeft',
        volumeId: 'volume-1',
      },
      model: undefined,
      prompt: 'Translate the manga text.',
      selectedText: '',
    },
    success: true,
  });
});

test('rejects invalid manga image translation references', () => {
  assert.deepEqual(parseReaderTranslationInput({
    mangaImage: {
      doublePageIncludesCover: false,
      pageIndex: 0,
      pageLayout: 'single',
      pageTurnDirection: 'leftToRight',
      volumeId: 'volume-1',
    },
    selectedText: '',
  }), {
    error: 'Book id is required for manga image translation.',
    success: false,
  });

  assert.deepEqual(parseReaderTranslationInput({
    bookId: 'book-1',
    mangaImage: {
      doublePageIncludesCover: false,
      pageIndex: -1,
      pageLayout: 'adaptive',
      pageTurnDirection: 'leftToRight',
      volumeId: 'volume-1',
    },
    selectedText: '',
  }), {
    error: 'Manga page index is invalid.',
    success: false,
  });
});
