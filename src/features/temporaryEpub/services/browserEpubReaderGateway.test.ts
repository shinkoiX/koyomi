import assert from 'node:assert/strict';
import test from 'node:test';

import type {BrowserEpubSession} from '../models/browserEpubTypes';
import {createBrowserEpubReaderGateway} from './browserEpubReaderGateway';

test('serves single and batched chapters without making HTTP requests', async () => {
  const session = createSession();
  const gateway = createBrowserEpubReaderGateway({
    get: (documentId) => documentId === 'document-1' ? session : null,
  });

  const selected = await gateway.getReaderBook('document-1', {chapterId: 'chapter-2'});
  assert.equal(selected.selectedChapterId, 'chapter-2');
  assert.deepEqual(selected.chapterParagraphs, ['Second']);
  assert.equal(selected.bookStylesheet, '.reader-content .book {}');

  const batch = await gateway.getReaderBookChapters('document-1', {
    chapterIds: ['chapter-1'],
  });
  assert.equal(batch.bookStylesheet, '.reader-content .book {}');
  assert.deepEqual(batch.chapterContents, [{
    chapterId: 'chapter-1',
    chapterParagraphs: ['First'],
    chapterTitle: 'Chapter 1',
  }]);

  await assert.rejects(gateway.getReaderBook('missing'), /no longer available/);
});

function createSession(): BrowserEpubSession {
  return {
    descriptor: {
      author: 'Author',
      cover: '',
      documentId: 'document-1',
      fileName: 'book.epub',
      size: 4,
      title: 'Book',
    },
    document: {
      author: 'Author',
      chapters: [
        {id: 'chapter-1', order: 0, paragraphs: ['First'], title: 'Chapter 1'},
        {id: 'chapter-2', order: 1, paragraphs: ['Second'], title: 'Chapter 2'},
      ],
      bookStylesheet: '.reader-content .book {}',
      contentRevision: 'document-1',
      documentId: 'document-1',
      title: 'Book',
    },
    objectUrls: [],
  };
}
