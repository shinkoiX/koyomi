import assert from 'node:assert/strict';
import test from 'node:test';

import {readerAppearanceSettingsDefaults} from '@/features/reader/config/appearanceSettings';
import {
  getReaderPageLayoutKey,
  type ReaderPageLayoutInput,
} from './readerPageLayoutCache';

test('invalidates reader page layouts when frame dimensions or typography change', () => {
  const input = createLayoutInput();
  const originalKey = getReaderPageLayoutKey(input);

  assert.notEqual(getReaderPageLayoutKey({...input, pageWidth: input.pageWidth + 1}), originalKey);
  assert.notEqual(getReaderPageLayoutKey({...input, fontRevision: 1}), originalKey);
  assert.notEqual(getReaderPageLayoutKey({
    ...input,
    readerAppearanceSettings: {
      ...input.readerAppearanceSettings,
      fontSize: input.readerAppearanceSettings.fontSize + 1,
    },
  }), originalKey);
});

test('reuses reader page layouts when only paint settings change', () => {
  const input = createLayoutInput();
  const originalKey = getReaderPageLayoutKey(input);

  assert.equal(getReaderPageLayoutKey({
    ...input,
    readerAppearanceSettings: {
      ...input.readerAppearanceSettings,
      backgroundColor: 'dark',
      textColor: 'white',
    },
  }), originalKey);
});

test('invalidates reader page layouts when chapter content changes under the same id', () => {
  const input = createLayoutInput();

  assert.notEqual(getReaderPageLayoutKey({
    ...input,
    chapter: {
      ...input.chapter,
      chapterParagraphs: [...input.chapter.chapterParagraphs, 'New paragraph'],
    },
  }), getReaderPageLayoutKey(input));
});

function createLayoutInput(): ReaderPageLayoutInput {
  return {
    chapter: {
      bookId: 'book-1',
      chapterId: 'chapter-1',
      chapterParagraphs: ['First paragraph', 'Second paragraph'],
      chapterTitle: 'Chapter 1',
    },
    flow: 'horizontal',
    pageHeight: 900,
    pageWidth: 600,
    readerAppearanceSettings: readerAppearanceSettingsDefaults,
  };
}
