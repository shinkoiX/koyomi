import assert from 'node:assert/strict';
import test from 'node:test';

import type {BrowserEpubSession} from '../models/browserEpubTypes';
import {browserEpubMaximumFileSize, createBrowserEpubSessionStore} from './browserEpubSessionStore';

test('keeps opened books in module memory and revokes their object URLs when removed', async () => {
  const revokedUrls: string[] = [];
  const session = createSession();
  const store = createBrowserEpubSessionStore({
    createDocumentId: () => 'document-1',
    parse: async () => session,
    revokeObjectUrl: (url) => revokedUrls.push(url),
  });
  let notifications = 0;
  const unsubscribe = store.subscribe(() => {
    notifications += 1;
  });

  await store.open(new File(['book'], 'book.epub'));
  assert.equal(store.get('document-1'), session);
  assert.deepEqual(store.getSnapshot(), [session.descriptor]);
  assert.equal(notifications, 1);

  store.remove('document-1');
  assert.equal(store.get('document-1'), null);
  assert.deepEqual(revokedUrls, ['blob:cover', 'blob:chapter-image']);
  assert.equal(notifications, 2);
  unsubscribe();
});

test('validates files at the browser file boundary', async () => {
  const store = createBrowserEpubSessionStore({
    createDocumentId: () => 'unused',
    parse: async () => createSession(),
    revokeObjectUrl: () => undefined,
  });

  await assert.rejects(store.open(new File([], 'empty.epub')), /empty/);
  await assert.rejects(store.open(new File(['book'], 'book.zip')), /\.epub extension/);

  const oversized = new File([], 'large.epub');
  Object.defineProperty(oversized, 'size', {value: browserEpubMaximumFileSize + 1});
  await assert.rejects(store.open(oversized), /80 MB/);
});

function createSession(): BrowserEpubSession {
  return {
    descriptor: {
      author: 'Author',
      cover: 'blob:cover',
      documentId: 'document-1',
      fileName: 'book.epub',
      size: 4,
      title: 'Book',
    },
    document: {
      author: 'Author',
      chapters: [{
        id: 'chapter-1',
        order: 0,
        paragraphs: ['Text'],
        title: 'Chapter 1',
      }],
      bookStylesheet: '.reader-content .book {}',
      contentRevision: 'document-1',
      documentId: 'document-1',
      title: 'Book',
    },
    objectUrls: ['blob:cover', 'blob:chapter-image'],
  };
}
