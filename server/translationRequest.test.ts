import assert from 'node:assert/strict';
import test from 'node:test';

import {parseReaderTranslationInput} from './translationRequest.js';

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
