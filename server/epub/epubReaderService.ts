import {getReaderZipArchive, getReaderZipArchiveVersion} from '../archive/readerZipArchiveCache.js';
import {getActiveBookFileByBookId, getBookContentRevision} from '../books/bookFileRepository.js';
import {getCatalogBookById} from '../books/catalogBookRepository.js';
import {readEpubReaderDocument, selectChapter} from './epubChapterReader.js';
import {getReaderResource} from './epubReaderResourceService.js';
import type {CachedReaderDocument} from './epubReaderTypes.js';
import {ReaderBookUnavailableError, ReaderResourceUnavailableError} from '../readerErrors.js';
import type {BookChaptersPayload, ReaderBookChaptersPayload, ReaderBookPayload} from '../types.js';

const readerDocumentCache = new Map<string, CachedReaderDocument>();

export {getReaderResource, ReaderBookUnavailableError, ReaderResourceUnavailableError};

export async function getReaderBook(bookId: string, chapterId?: string): Promise<ReaderBookPayload | null> {
  const readerDocument = await getCachedReaderDocument(bookId);

  if (!readerDocument) {
    return null;
  }

  const selectedChapter = selectChapter(readerDocument.chapters, chapterId);

  return {
    author: readerDocument.author,
    bookId,
    bookStylesheet: readerDocument.bookStylesheet,
    chapterParagraphs: selectedChapter.paragraphs,
    chapters: readerDocument.chapters.map(({id, majorTitle, order, title}) => ({id, majorTitle, order, title})),
    contentRevision: getBookContentRevision(bookId),
    selectedChapterId: selectedChapter.id,
    selectedChapterTitle: selectedChapter.title,
    title: readerDocument.title,
  };
}

export async function getReaderBookChapters(
  bookId: string,
  chapterIds: string[],
): Promise<ReaderBookChaptersPayload | null> {
  const readerDocument = await getCachedReaderDocument(bookId);

  if (!readerDocument) {
    return null;
  }

  const chapters = readerDocument.chapters.map(({id, majorTitle, order, title}) => ({id, majorTitle, order, title}));
  const chaptersById = new Map(readerDocument.chapters.map((chapter) => [chapter.id, chapter]));
  const chapterContents = chapterIds.flatMap((chapterId) => {
    const chapter = chaptersById.get(chapterId);

    return chapter
      ? [{
        chapterId: chapter.id,
        chapterParagraphs: chapter.paragraphs,
        chapterTitle: chapter.title,
      }]
      : [];
  });

  return {
    author: readerDocument.author,
    bookId,
    bookStylesheet: readerDocument.bookStylesheet,
    chapterContents,
    chapters,
    contentRevision: getBookContentRevision(bookId),
    title: readerDocument.title,
  };
}

export async function getBookChapters(bookId: string): Promise<BookChaptersPayload | null> {
  const readerDocument = await getCachedReaderDocument(bookId);

  if (!readerDocument) {
    return null;
  }

  return {
    bookId,
    chapters: readerDocument.chapters.map(({id, majorTitle, order, title}) => ({id, majorTitle, order, title})),
  };
}

async function getCachedReaderDocument(bookId: string) {
  const book = getCatalogBookById(bookId);
  const activeBookFile = getActiveBookFileByBookId(bookId);

  if (!book || !activeBookFile) {
    return null;
  }

  const cacheKey = getReaderZipArchiveVersion(activeBookFile);
  const cachedDocument = readerDocumentCache.get(bookId);
  const readerDocument = cachedDocument?.cacheKey === cacheKey
    ? cachedDocument
    : await loadReaderDocument(bookId, cacheKey, activeBookFile, {
      author: book.author,
      title: book.title,
    });

  return readerDocument;
}

async function loadReaderDocument(
  bookId: string,
  cacheKey: string,
  bookFile: NonNullable<ReturnType<typeof getActiveBookFileByBookId>>,
  book: {author: string; title: string},
) {
  const archive = await getReaderZipArchive(bookFile);
  const {bookStylesheet, chapters} = await readEpubReaderDocument(
    bookId,
    archive,
    book.title,
    getReaderZipArchiveVersion(bookFile),
  );

  if (chapters.length === 0) {
    throw new ReaderBookUnavailableError('This EPUB does not contain readable chapters yet.');
  }

  const readerDocument: CachedReaderDocument = {
    author: book.author,
    bookStylesheet,
    cacheKey,
    chapters,
    title: book.title,
  };

  readerDocumentCache.set(bookId, readerDocument);
  return readerDocument;
}
