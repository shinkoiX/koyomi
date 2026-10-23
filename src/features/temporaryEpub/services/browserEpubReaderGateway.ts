import type {
  ReaderBookChaptersPayload,
  ReaderBookPayload,
} from '@/features/library/models/types';
import type {ReaderDocumentGateway} from '@/services/library/readerGateway';

import {browserEpubSessionStore} from './browserEpubSessionStore';

interface BrowserEpubReaderSessionSource {
  get: typeof browserEpubSessionStore.get;
}

export function createBrowserEpubReaderGateway(
  sessionSource: BrowserEpubReaderSessionSource,
): ReaderDocumentGateway {
  const requireSession = (documentId: string) => {
    const session = sessionSource.get(documentId);

    if (!session) {
      throw new Error('This EPUB is no longer available in this browser session.');
    }

    return session;
  };

  return {
  async getReaderBook(documentId, options) {
    options?.signal?.throwIfAborted();
    const session = requireSession(documentId);
    const selectedChapter = session.document.chapters.find((chapter) =>
      chapter.id === options?.chapterId) ?? session.document.chapters[0];

    return {
      author: session.document.author,
      bookId: documentId,
      bookStylesheet: session.document.bookStylesheet,
      chapterParagraphs: selectedChapter.paragraphs,
      chapters: session.document.chapters.map(({id, majorTitle, order, title}) => ({
        id,
        majorTitle,
        order,
        title,
      })),
      contentRevision: session.document.contentRevision,
      selectedChapterId: selectedChapter.id,
      selectedChapterTitle: selectedChapter.title,
      title: session.document.title,
    } satisfies ReaderBookPayload;
  },

  async getReaderBookChapters(documentId, input, options) {
    options?.signal?.throwIfAborted();
    const session = requireSession(documentId);
    const chapterIds = new Set(input.chapterIds);

    return {
      author: session.document.author,
      bookId: documentId,
      bookStylesheet: session.document.bookStylesheet,
      chapterContents: session.document.chapters
        .filter((chapter) => chapterIds.has(chapter.id))
        .map((chapter) => ({
          chapterId: chapter.id,
          chapterParagraphs: chapter.paragraphs,
          chapterTitle: chapter.title,
        })),
      chapters: session.document.chapters.map(({id, majorTitle, order, title}) => ({
        id,
        majorTitle,
        order,
        title,
      })),
      contentRevision: session.document.contentRevision,
      title: session.document.title,
    } satisfies ReaderBookChaptersPayload;
  },
  };
}

export const browserEpubReaderGateway = createBrowserEpubReaderGateway(
  browserEpubSessionStore,
);
