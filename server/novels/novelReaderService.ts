import {getReaderZipArchiveVersion} from '../archive/readerZipArchiveCache.js';
import {getActiveBookFileByBookId, getBookContentRevision} from '../books/bookFileRepository.js';
import {getCatalogBookById} from '../books/catalogBookRepository.js';
import {getFileNavigation} from '../metadata/navigationRepository.js';
import {selectChapter} from '../epub/epubChapterReader.js';
import type {CachedReaderDocument} from '../epub/epubReaderTypes.js';
import {ReaderBookUnavailableError, ReaderResourceUnavailableError} from '../readerErrors.js';
import type {BookChaptersPayload, ReaderBookChaptersPayload, ReaderBookPayload} from '../types.js';
import {chapterSummaries, chapterTitle, getNovelChapterIndex} from './novelChapterIndex.js';
import {getNovelFormatAdapter} from './novelFormatRegistry.js';

const maxCachedReaderDocuments = 24;
const readerDocumentCache = new Map<string, CachedReaderDocument>();

export {ReaderBookUnavailableError, ReaderResourceUnavailableError};

export async function getReaderBook(bookId: string, chapterId?: string): Promise<ReaderBookPayload | null> {
  const readerDocument = await getCachedReaderDocument(bookId);

  if (!readerDocument) {
    return null;
  }

  const selectedChapter = selectChapter(readerDocument.chapters, chapterId);

  return {
    author: readerDocument.author,
    bookId,
    navigation: readerDocument.navigation,
    bookStylesheet: readerDocument.bookStylesheet,
    chapterParagraphs: selectedChapter.paragraphs,
    chapters: chapterSummaries(readerDocument.chapters, readerDocument.title),
    contentRevision: getBookContentRevision(bookId),
    selectedChapterId: selectedChapter.id,
    selectedChapterTitle: chapterTitle(selectedChapter, readerDocument.title),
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

  const chapters = chapterSummaries(readerDocument.chapters, readerDocument.title);
  const chaptersById = new Map(readerDocument.chapters.map((chapter) => [chapter.id, chapter]));
  const chapterContents = chapterIds.flatMap((chapterId) => {
    const chapter = chaptersById.get(chapterId);

    return chapter
      ? [{
        chapterId: chapter.id,
        chapterParagraphs: chapter.paragraphs,
        chapterTitle: chapterTitle(chapter, readerDocument.title),
      }]
      : [];
  });

  return {
    author: readerDocument.author,
    bookId,
    navigation: readerDocument.navigation,
    bookStylesheet: readerDocument.bookStylesheet,
    chapterContents,
    chapters,
    contentRevision: getBookContentRevision(bookId),
    title: readerDocument.title,
  };
}

export async function getBookChapters(bookId: string): Promise<BookChaptersPayload | null> {
  const book = getCatalogBookById(bookId);
  const file = getActiveBookFileByBookId(bookId);
  if (!book || !file) return null;

  const index = await getNovelChapterIndex(file);
  return {
    bookId,
    navigation: getFileNavigation(file).navigation ?? (index.implicit ? [] : undefined),
    chapters: chapterSummaries(index.chapters, book.title),
  };
}

export async function getReaderResource(bookId: string, resourcePath: string) {
  const activeBookFile = getActiveBookFileByBookId(bookId);

  if (!activeBookFile) {
    throw new ReaderResourceUnavailableError('Book resource not found.');
  }

  const adapter = getNovelFormatAdapter(activeBookFile.storedPath);
  return adapter.readResource(activeBookFile, resourcePath);
}

export function clearNovelReaderDocumentCache() {
  readerDocumentCache.clear();
}

async function getCachedReaderDocument(bookId: string) {
  const book = getCatalogBookById(bookId);
  const activeBookFile = getActiveBookFileByBookId(bookId);

  if (!book || !activeBookFile) {
    return null;
  }

  const cacheKey = getReaderZipArchiveVersion(activeBookFile);
  const cachedDocument = readerDocumentCache.get(bookId);

  if (cachedDocument?.cacheKey === cacheKey) {
    touchCachedReaderDocument(bookId, cachedDocument);
    return {...cachedDocument, title: book.title, author: book.author, navigation: getFileNavigation(activeBookFile).navigation};
  }

  const loaded = await loadReaderDocument(bookId, cacheKey, activeBookFile, {
    author: book.author,
    title: book.title,
  });
  return {...loaded, navigation: getFileNavigation(activeBookFile).navigation};
}

async function loadReaderDocument(
  bookId: string,
  cacheKey: string,
  bookFile: NonNullable<ReturnType<typeof getActiveBookFileByBookId>>,
  book: {author: string; title: string},
) {
  const adapter = getNovelFormatAdapter(bookFile.storedPath);
  const {bookStylesheet, chapters} = await adapter.readDocument({
    bookFile,
    bookId,
    fallbackTitle: book.title,
    resourceVersion: cacheKey,
  });

  if (chapters.length === 0) {
    throw new ReaderBookUnavailableError('This book does not contain readable chapters yet.');
  }

  const readerDocument: CachedReaderDocument = {
    author: book.author,
    bookStylesheet,
    cacheKey,
    chapters,
    title: book.title,
  };

  setCachedReaderDocument(bookId, readerDocument);
  return readerDocument;
}

function touchCachedReaderDocument(bookId: string, document: CachedReaderDocument) {
  readerDocumentCache.delete(bookId);
  readerDocumentCache.set(bookId, document);
}

function setCachedReaderDocument(bookId: string, document: CachedReaderDocument) {
  readerDocumentCache.delete(bookId);
  readerDocumentCache.set(bookId, document);

  while (readerDocumentCache.size > maxCachedReaderDocuments) {
    const oldestKey = readerDocumentCache.keys().next().value as string | undefined;

    if (!oldestKey) {
      return;
    }

    readerDocumentCache.delete(oldestKey);
  }
}
