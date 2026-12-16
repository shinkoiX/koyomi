import assert from 'node:assert/strict';
import test from 'node:test';

import {messages} from '@/i18n';

import {
  type MangaImageActionTarget,
  openMangaImageInNewTab,
  shareMangaImageWithChatGpt,
} from './mangaImageActions';

test('copies the prompt before sharing a manga image with ChatGPT', async () => {
  const originalNavigator = globalThis.navigator;
  const calls: string[] = [];
  const toastMessages: string[] = [];

  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: {
      canShare: () => true,
      clipboard: {
        writeText: (text: string) => {
          calls.push(`copy:${text}`);
          return Promise.resolve();
        },
      },
      share: (shareData: ShareData) => {
        calls.push(`share:${shareData.text}`);
        return Promise.resolve();
      },
    },
  });

  try {
    await shareMangaImageWithChatGpt(
      createTarget(),
      '  Translate this image  ',
      new Blob(['image'], {type: 'image/png'}),
      (message) => toastMessages.push(message),
    );

    assert.deepEqual(calls, [
      'copy:Translate this image',
      'share:Translate this image',
    ]);
    assert.deepEqual(toastMessages, [messages.reader.mangaImageMenu.chatgptPromptCopied]);
  } finally {
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: originalNavigator,
    });
  }
});

test('does not clear the clipboard when sharing with an empty prompt', async () => {
  const originalNavigator = globalThis.navigator;
  let clipboardWriteCount = 0;

  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: {
      canShare: () => true,
      clipboard: {
        writeText: () => {
          clipboardWriteCount += 1;
          return Promise.resolve();
        },
      },
      share: () => Promise.resolve(),
    },
  });

  try {
    await shareMangaImageWithChatGpt(
      createTarget(),
      '   ',
      new Blob(['image'], {type: 'image/png'}),
      () => {},
    );

    assert.equal(clipboardWriteCount, 0);
  } finally {
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: originalNavigator,
    });
  }
});

test('opens WYSIWYG objectUrl in new tab when available', () => {
  const originalWindow = globalThis.window;
  const opened: string[] = [];

  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {
      open: (url: string) => {
        opened.push(url);
      },
    },
  });

  try {
    openMangaImageInNewTab(createTarget());
    assert.deepEqual(opened, ['blob:image']);
  } finally {
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: originalWindow,
    });
  }
});

function createTarget(): MangaImageActionTarget {
  return {
    imageElement: {} as HTMLImageElement,
    imageUrl: '/image.png',
    objectUrl: 'blob:image',
    pageIndex: 2,
  };
}
