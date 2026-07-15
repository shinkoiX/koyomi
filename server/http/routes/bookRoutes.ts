import type {Express} from 'express';

import {deleteLibraryBook} from '../../books/bookDeletionService.js';
import {broadcastCatalogChanged} from '../../catalog/catalogEvents.js';
import {getBookDetail} from '../../catalogService.js';
import {BookNotFoundError} from '../../books/bookRepository.js';
import {getCatalogBookById, searchCatalogBooks} from '../../books/catalogBookRepository.js';
import {
  getBookChapters,
  getReaderBook,
  getReaderBookChapters,
  getReaderResource,
  ReaderBookUnavailableError,
  ReaderResourceUnavailableError,
} from '../../epub/epubReaderService.js';
import {
  parseDeleteBookInput,
  parseMangaVolumeCompletionInput,
  parseReaderChapterBatchInput,
} from '../bookRequestParsers.js';
import {addFavoriteBook, removeFavoriteBook} from '../../library/favoriteBookRepository.js';
import {clearBookCompleted, markBookCompleted} from '../../library/completedBookRepository.js';
import {getRequestLogger} from '../../logger.js';
import {getCurrentReadingProgress} from '../../library/readingProgressQueryService.js';
import {parseReadingProgressInput} from '../../library/readingProgressRequest.js';
import {
  ReadingProgressRevisionConflictError,
  saveReadingProgress,
} from '../../library/readingProgressService.js';
import {getMangaReaderBook, getMangaReaderPage} from '../../manga/mangaReaderService.js';
import {
  clearMangaVolumesCompleted,
  markAllMangaVolumesCompleted,
  markMangaVolumesCompleted,
} from '../../manga/mangaVolumeCompletionService.js';
import {getMangaBookVolumes} from '../../manga/mangaVolumeService.js';
import type {MangaReaderPageTurnDirection, MangaReaderResolvedPageLayout} from '../../types.js';

export function registerBookRoutes(app: Express) {
  app.get('/api/books/search', (request, response) => {
    const query = typeof request.query.q === 'string' ? request.query.q : '';
    const requestedLimit = typeof request.query.limit === 'string' ? Number(request.query.limit) : 8;
    const limit = Number.isFinite(requestedLimit) ? requestedLimit : 8;

    response.json(searchCatalogBooks(query, limit));
  });

  app.get('/api/books/:bookId', (request, response) => {
    const book = getBookDetail(request.params.bookId);

    if (!book) {
      response.status(404).json({error: 'Book not found.'});
      return;
    }

    response.json(book);
  });

  app.delete('/api/books/:bookId', async (request, response) => {
    const requestLogger = getRequestLogger(response).child({bookId: request.params.bookId});
    const parsedInput = parseDeleteBookInput(request.body);

    if (parsedInput.success === false) {
      response.status(400).json({error: parsedInput.error});
      return;
    }

    try {
      await deleteLibraryBook({
        bookId: request.params.bookId,
        deleteSourceFiles: parsedInput.data.deleteSourceFiles,
      });
      requestLogger.info({deleteSourceFiles: parsedInput.data.deleteSourceFiles}, 'Deleted book');
      response.status(204).end();
    } catch (error) {
      if (error instanceof BookNotFoundError) {
        requestLogger.warn('Book delete target not found');
        response.status(404).json({error: error.message});
        return;
      }

      requestLogger.error({err: error}, 'Failed to delete book');
      response.status(500).json({error: 'Failed to delete book.'});
    }
  });

  app.put('/api/books/:bookId/favorite', (request, response) => {
    if (!getCatalogBookById(request.params.bookId)) {
      response.status(404).json({error: 'Book not found.'});
      return;
    }

    addFavoriteBook(request.params.bookId);
    response.status(204).end();
  });

  app.delete('/api/books/:bookId/favorite', (request, response) => {
    if (!getCatalogBookById(request.params.bookId)) {
      response.status(404).json({error: 'Book not found.'});
      return;
    }

    removeFavoriteBook(request.params.bookId);
    response.status(204).end();
  });

  app.put('/api/books/:bookId/completion', (request, response) => {
    const book = getCatalogBookById(request.params.bookId);

    if (!book) {
      response.status(404).json({error: 'Book not found.'});
      return;
    }

    if (book.bookType === 'Manga') {
      const change = markAllMangaVolumesCompleted(book.id);

      if (!change) {
        response.status(422).json({error: 'This manga does not contain readable volumes.'});
        return;
      }

      if (change.bookCompletionChanged || change.volumeCompletionChanged) {
        broadcastCatalogChanged({shelfId: book.shelfId});
      }
      response.status(204).end();
      return;
    }

    if (markBookCompleted(book.id)) {
      broadcastCatalogChanged({shelfId: book.shelfId});
    }
    response.status(204).end();
  });

  app.delete('/api/books/:bookId/completion', (request, response) => {
    const book = getCatalogBookById(request.params.bookId);

    if (!book) {
      response.status(404).json({error: 'Book not found.'});
      return;
    }

    if (book.bookType === 'Manga') {
      response.status(409).json({error: 'Manga completion is managed through volume completion.'});
      return;
    }

    if (clearBookCompleted(book.id)) {
      broadcastCatalogChanged({shelfId: book.shelfId});
    }
    response.status(204).end();
  });

  app.put('/api/books/:bookId/manga/volumes/:volumeId/completion', (request, response) => {
    const book = getCatalogBookById(request.params.bookId);

    if (!book || book.bookType !== 'Manga') {
      response.status(404).json({error: 'Manga not found.'});
      return;
    }

    const parsedInput = parseMangaVolumeCompletionInput(request.body);

    if (parsedInput.success === false) {
      response.status(400).json({error: parsedInput.error});
      return;
    }

    const change = markMangaVolumesCompleted(
      book.id,
      request.params.volumeId,
      parsedInput.data.scope,
    );

    if (!change) {
      response.status(404).json({error: 'Manga volume not found.'});
      return;
    }

    if (change.bookCompletionChanged || change.volumeCompletionChanged) {
      broadcastCatalogChanged({shelfId: book.shelfId});
    }
    response.status(204).end();
  });

  app.delete('/api/books/:bookId/manga/volumes/:volumeId/completion', (request, response) => {
    const book = getCatalogBookById(request.params.bookId);

    if (!book || book.bookType !== 'Manga') {
      response.status(404).json({error: 'Manga not found.'});
      return;
    }

    const parsedInput = parseMangaVolumeCompletionInput(request.body);

    if (parsedInput.success === false) {
      response.status(400).json({error: parsedInput.error});
      return;
    }

    const change = clearMangaVolumesCompleted(
      book.id,
      request.params.volumeId,
      parsedInput.data.scope,
    );

    if (!change) {
      response.status(404).json({error: 'Manga volume not found.'});
      return;
    }

    if (change.bookCompletionChanged || change.volumeCompletionChanged) {
      broadcastCatalogChanged({shelfId: book.shelfId});
    }
    response.status(204).end();
  });

  app.get('/api/books/:bookId/chapters', async (request, response) => {
    const requestLogger = getRequestLogger(response).child({bookId: request.params.bookId});

    try {
      const book = getCatalogBookById(request.params.bookId);

      if (!book) {
        requestLogger.warn('Book chapters not found');
        response.status(404).json({error: 'Book not found.'});
        return;
      }

      const chapters = book.bookType === 'Manga'
        ? await getMangaBookVolumes(book.id)
        : await getBookChapters(book.id);

      response.json(chapters);
    } catch (error) {
      if (error instanceof ReaderBookUnavailableError) {
        requestLogger.warn({err: error}, 'Book chapters are unavailable');
        response.status(422).json({error: error.message});
        return;
      }

      requestLogger.error({err: error}, 'Failed to read book chapters');
      response.status(500).json({error: 'Failed to read book chapters.'});
    }
  });

  app.post('/api/books/:bookId/reader/chapters', async (request, response) => {
    const requestLogger = getRequestLogger(response).child({bookId: request.params.bookId});
    const parsedInput = parseReaderChapterBatchInput(request.body);

    if (parsedInput.success === false) {
      response.status(400).json({error: parsedInput.error});
      return;
    }

    try {
      const readerBookChapters = await getReaderBookChapters(request.params.bookId, parsedInput.data.chapterIds);

      if (!readerBookChapters) {
        requestLogger.warn('Reader book not found');
        response.status(404).json({error: 'Book not found.'});
        return;
      }

      response.json(readerBookChapters);
    } catch (error) {
      if (error instanceof ReaderBookUnavailableError) {
        requestLogger.warn({err: error}, 'Reader book is unavailable');
        response.status(422).json({error: error.message});
        return;
      }

      requestLogger.error({err: error}, 'Failed to read reader chapters');
      response.status(500).json({error: 'Failed to read reader chapters.'});
    }
  });

  app.get('/api/books/:bookId/reader', async (request, response) => {
    const requestLogger = getRequestLogger(response).child({bookId: request.params.bookId});

    try {
      const chapterId = typeof request.query.chapter === 'string' ? request.query.chapter : undefined;
      const readerBook = await getReaderBook(request.params.bookId, chapterId);

      if (!readerBook) {
        requestLogger.warn({chapterId}, 'Reader book not found');
        response.status(404).json({error: 'Book not found.'});
        return;
      }

      response.json(readerBook);
    } catch (error) {
      if (error instanceof ReaderBookUnavailableError) {
        requestLogger.warn({chapterId: request.query.chapter, err: error}, 'Reader book is unavailable');
        response.status(422).json({error: error.message});
        return;
      }

      requestLogger.error({chapterId: request.query.chapter, err: error}, 'Failed to read book');
      response.status(500).json({error: 'Failed to read book.'});
    }
  });

  app.get('/api/books/:bookId/manga/reader', async (request, response) => {
    const requestLogger = getRequestLogger(response).child({bookId: request.params.bookId});
    const volumeId = typeof request.query.volume === 'string' ? request.query.volume : undefined;
    const pageLayout = parseMangaReaderPageLayout(request.query.pageLayout);
    const pageTurnDirection = parseMangaReaderPageTurnDirection(request.query.pageTurnDirection);
    const doublePageIncludesCover = parseMangaReaderDoublePageIncludesCover(
      request.query.doublePageIncludesCover,
    );

    if (!pageLayout || !pageTurnDirection || doublePageIncludesCover === null) {
      response.status(400).json({error: 'Manga reader page layout is invalid.'});
      return;
    }

    try {
      const readerBook = await getMangaReaderBook(
        request.params.bookId,
        volumeId,
        pageLayout,
        pageTurnDirection,
        doublePageIncludesCover,
      );

      if (!readerBook) {
        requestLogger.warn({volumeId}, 'Manga reader book not found');
        response.status(404).json({error: 'Book not found.'});
        return;
      }

      response.json(readerBook);
    } catch (error) {
      if (error instanceof ReaderBookUnavailableError) {
        requestLogger.warn({err: error, volumeId}, 'Manga reader book is unavailable');
        response.status(422).json({error: error.message});
        return;
      }

      requestLogger.error({err: error, volumeId}, 'Failed to read manga book');
      response.status(500).json({error: 'Failed to read manga book.'});
    }
  });

  app.get('/api/books/:bookId/progress', (request, response) => {
    response.json(getCurrentReadingProgress(request.params.bookId));
  });

  app.put('/api/books/:bookId/progress', (request, response) => {
    const requestLogger = getRequestLogger(response).child({bookId: request.params.bookId});
    const book = getCatalogBookById(request.params.bookId);

    if (!book) {
      response.status(404).json({error: 'Book not found.'});
      return;
    }

    const parsedInput = parseReadingProgressInput(request.params.bookId, request.body);

    if (parsedInput.success === false) {
      response.status(400).json({error: parsedInput.error});
      return;
    }

    try {
      const savedProgress = saveReadingProgress(parsedInput.data);

      if (savedProgress.completionChanged || savedProgress.volumeCompletionChanged) {
        broadcastCatalogChanged({shelfId: book.shelfId});
      }
      response.json(savedProgress.progress);
    } catch (error) {
      if (error instanceof ReadingProgressRevisionConflictError) {
        requestLogger.warn('Rejected reading progress for an outdated content revision');
        response.status(409).json({error: error.message});
        return;
      }

      requestLogger.error({err: error}, 'Failed to save reading progress');
      response.status(500).json({error: 'Failed to save reading progress.'});
    }
  });

  app.get('/api/books/:bookId/resource', async (request, response) => {
    const requestLogger = getRequestLogger(response).child({bookId: request.params.bookId});
    const resourcePath = typeof request.query.path === 'string' ? request.query.path : '';
    const requestedVersion = typeof request.query.v === 'string' ? request.query.v : '';

    if (!resourcePath) {
      response.status(400).json({error: 'Book resource path is required.'});
      return;
    }

    try {
      const resource = await getReaderResource(request.params.bookId, resourcePath);
      response.setHeader(
        'Cache-Control',
        requestedVersion === resource.contentVersion
          ? 'private, max-age=31536000, immutable'
          : 'private, no-cache',
      );
      response.type(resource.contentType).send(resource.buffer);
    } catch (error) {
      if (error instanceof ReaderResourceUnavailableError) {
        requestLogger.warn({err: error, resourcePath}, 'Reader resource is unavailable');
        response.status(404).json({error: error.message});
        return;
      }

      requestLogger.error({err: error, resourcePath}, 'Failed to load reader resource');
      response.status(500).json({error: 'Failed to load reader resource.'});
    }
  });

  app.get('/api/books/:bookId/manga/volumes/:volumeId/pages/:pageIndex.webp', async (request, response) => {
    const requestLogger = getRequestLogger(response).child({
      bookId: request.params.bookId,
      pageLayout: request.query.pageLayout,
      pageIndex: request.params.pageIndex,
      doublePageIncludesCover: request.query.doublePageIncludesCover,
      pageTurnDirection: request.query.pageTurnDirection,
      volumeId: request.params.volumeId,
    });
    const pageIndex = parseMangaPageIndex(request.params.pageIndex);
    const pageLayout = parseMangaReaderPageLayout(request.query.pageLayout);
    const pageTurnDirection = parseMangaReaderPageTurnDirection(request.query.pageTurnDirection);
    const doublePageIncludesCover = parseMangaReaderDoublePageIncludesCover(
      request.query.doublePageIncludesCover,
    );

    if (pageIndex === null) {
      response.status(400).json({error: 'Manga page index is invalid.'});
      return;
    }

    if (!pageLayout || !pageTurnDirection || doublePageIncludesCover === null) {
      response.status(400).json({error: 'Manga reader page layout is invalid.'});
      return;
    }

    try {
      const page = await getMangaReaderPage(
        request.params.bookId,
        request.params.volumeId,
        pageIndex,
        pageLayout,
        pageTurnDirection,
        doublePageIncludesCover,
      );

      response.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      response.type(page.contentType).send(page.buffer);
    } catch (error) {
      if (error instanceof ReaderResourceUnavailableError) {
        requestLogger.warn({err: error}, 'Manga page is unavailable');
        response.status(404).json({error: error.message});
        return;
      }

      requestLogger.error({err: error}, 'Failed to load manga page');
      response.status(500).json({error: 'Failed to load manga page.'});
    }
  });
}

function parseMangaPageIndex(value: string | undefined) {
  if (value === undefined) {
    return null;
  }

  const pageIndex = Number(value);

  return Number.isInteger(pageIndex) && pageIndex >= 0 ? pageIndex : null;
}

function parseMangaReaderPageLayout(value: unknown): MangaReaderResolvedPageLayout | null {
  if (value === undefined) {
    return 'original';
  }

  return value === 'original' || value === 'single' || value === 'double' ? value : null;
}

function parseMangaReaderPageTurnDirection(value: unknown): MangaReaderPageTurnDirection | null {
  if (value === undefined) {
    return 'rightToLeft';
  }

  return value === 'rightToLeft' || value === 'leftToRight' ? value : null;
}

function parseMangaReaderDoublePageIncludesCover(value: unknown) {
  if (value === undefined) {
    return false;
  }

  if (value === 'true') {
    return true;
  }

  return value === 'false' ? false : null;
}
