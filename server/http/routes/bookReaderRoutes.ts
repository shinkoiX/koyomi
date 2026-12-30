import type {Express} from 'express';

import {getNextSeriesBook, getPreviousSeriesBook} from '../../catalog/readerContinuation.js';
import {getBookContentRevision} from '../../books/bookFileRepository.js';
import {resolveSeriesResumeTarget} from '../../books/seriesResumeService.js';
import {getReadingProgressForRevision} from '../../library/readingProgressQueryService.js';
import {getReaderBootstrap} from '../../library/readerBootstrapService.js';
import {listSeriesBooks} from '../../metadata/navigationRepository.js';
import {getCatalogBookById} from '../../books/catalogBookRepository.js';
import {
  getBookChapters,
  getReaderBook,
  getReaderBookChapters,
  getReaderResource,
  ReaderBookUnavailableError,
  ReaderResourceUnavailableError,
} from '../../novels/novelReaderService.js';
import {getRequestLogger} from '../../logger.js';
import {
  getMangaReaderBook,
  getMangaReaderPage,
  getMangaReaderSourcePage,
} from '../../manga/mangaReaderService.js';
import {getMangaBookVolumes} from '../../manga/mangaVolumeService.js';
import {parseReaderChapterBatchInput} from '../bookRequestParsers.js';
import {parseMangaPageIndex, parseMangaReaderOptions} from '../mangaReaderRequestParsers.js';
import {parseReaderBootstrapRequest} from '../readerBootstrapRequestParsers.js';
import {signMediaUrlsInPayload} from '../mediaRedirect.js';
import {respondToRouteError} from '../routeErrorResponse.js';

const readerBookErrorMapping = [
  {errorClass: ReaderBookUnavailableError, statusCode: 422},
];
const readerResourceErrorMapping = [
  {errorClass: ReaderResourceUnavailableError, statusCode: 404},
];

export function registerBookReaderRoutes(app: Express) {
  app.get('/api/books/:bookId/next-book', (request, response) => {
    try {
      response.set('Cache-Control', 'no-store').json(getNextSeriesBook(request.params.bookId));
    } catch (error) {
      respondToRouteError({
        error, expectedErrors: [], response, requestLogger: getRequestLogger(response),
        fallbackMessage: 'Failed to look up the next book.',
        loggerMessage: 'Failed to resolve the next series book',
      });
    }
  });

  app.get('/api/books/:bookId/previous-book', (request, response) => {
    try {
      response.set('Cache-Control', 'no-store').json(getPreviousSeriesBook(request.params.bookId));
    } catch (error) {
      respondToRouteError({
        error, expectedErrors: [], response, requestLogger: getRequestLogger(response),
        fallbackMessage: 'Failed to look up the previous book.',
        loggerMessage: 'Failed to resolve the previous series book',
      });
    }
  });

  app.get('/api/books/:bookId/resume-target', (request, response) => {
    const requestLogger = getRequestLogger(response).child({bookId: request.params.bookId});

    try {
      const target = resolveSeriesResumeTarget(request.params.bookId);

      if (!target) {
        requestLogger.warn('Resume target book not found');
        response.status(404).json({error: 'Book not found.'});
        return;
      }

      response.set('Cache-Control', 'no-store').json(target);
    } catch (error) {
      respondToRouteError({
        error,
        expectedErrors: [],
        fallbackMessage: 'Failed to resolve reading resume target.',
        loggerMessage: 'Failed to resolve reading resume target',
        requestLogger,
        response,
      });
    }
  });

  app.get('/api/books/:bookId/reader/bootstrap', async (request, response) => {
    const requestLogger = getRequestLogger(response).child({bookId: request.params.bookId});
    const parsed = parseReaderBootstrapRequest(request.query);

    if (parsed.success === false) {
      response.status(400).json({error: parsed.error});
      return;
    }

    try {
      const bootstrap = await getReaderBootstrap(request.params.bookId, parsed.data);

      if (!bootstrap) {
        requestLogger.warn('Reader bootstrap book not found');
        response.status(404).json({error: 'Book not found.'});
        return;
      }

      response.set('Cache-Control', 'no-store').json(signMediaUrlsInPayload(request, bootstrap));
    } catch (error) {
      respondToRouteError({
        error,
        expectedErrors: readerBookErrorMapping,
        fallbackMessage: 'Failed to bootstrap reader.',
        loggerMessage: 'Failed to bootstrap reader',
        requestLogger,
        response,
      });
    }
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
      if (chapters) {
        const series = listSeriesBooks(book.id);
        if (series.length > 1) chapters.series = series;
        if (book.bookType === 'Manga') {
          const progress = getReadingProgressForRevision(book.id, getBookContentRevision(book.id));
          chapters.currentVolumeId = progress?.chapterId;
          chapters.currentPageIndex = progress?.paragraphIndex;
        }
      }
      response.json(signMediaUrlsInPayload(request, chapters));
    } catch (error) {
      respondToRouteError({
        error,
        expectedErrors: readerBookErrorMapping,
        fallbackMessage: 'Failed to read book chapters.',
        loggerMessage: 'Failed to read book chapters',
        requestLogger,
        response,
      });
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
      const chapters = await getReaderBookChapters(request.params.bookId, parsedInput.data.chapterIds);

      if (!chapters) {
        requestLogger.warn('Reader book not found');
        response.status(404).json({error: 'Book not found.'});
        return;
      }

      response.json(chapters);
    } catch (error) {
      respondToRouteError({
        error,
        expectedErrors: readerBookErrorMapping,
        fallbackMessage: 'Failed to read reader chapters.',
        loggerMessage: 'Failed to read reader chapters',
        requestLogger,
        response,
      });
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

      response.json(signMediaUrlsInPayload(request, readerBook));
    } catch (error) {
      respondToRouteError({
        error,
        expectedErrors: readerBookErrorMapping,
        fallbackMessage: 'Failed to read book.',
        loggerMessage: 'Failed to read book',
        requestLogger,
        response,
      });
    }
  });

  registerMangaReaderRoutes(app);
  registerReaderResourceRoutes(app);
}

function registerMangaReaderRoutes(app: Express) {
  app.get('/api/books/:bookId/manga/reader', async (request, response) => {
    const requestLogger = getRequestLogger(response).child({bookId: request.params.bookId});
    const volumeId = typeof request.query.volume === 'string' ? request.query.volume : undefined;
    const options = parseMangaReaderOptions(request.query);

    if (options.success === false) {
      response.status(400).json({error: options.error});
      return;
    }

    try {
      const readerBook = await getMangaReaderBook(
        request.params.bookId,
        volumeId,
        options.data.pageLayout,
        options.data.pageTurnDirection,
        options.data.doublePageIncludesCover,
      );

      if (!readerBook) {
        requestLogger.warn({volumeId}, 'Manga reader book not found');
        response.status(404).json({error: 'Book not found.'});
        return;
      }

      response.json(signMediaUrlsInPayload(request, readerBook));
    } catch (error) {
      respondToRouteError({
        error,
        expectedErrors: readerBookErrorMapping,
        fallbackMessage: 'Failed to read manga book.',
        loggerMessage: 'Failed to read manga book',
        requestLogger,
        response,
      });
    }
  });
}

function registerReaderResourceRoutes(app: Express) {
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
      respondToRouteError({
        error,
        expectedErrors: readerResourceErrorMapping,
        fallbackMessage: 'Failed to load reader resource.',
        loggerMessage: 'Failed to load reader resource',
        requestLogger,
        response,
      });
    }
  });

  app.get('/api/books/:bookId/manga/volumes/:volumeId/pages/:pageIndex.webp', async (request, response) => {
    const requestLogger = getRequestLogger(response).child({
      bookId: request.params.bookId,
      pageIndex: request.params.pageIndex,
      volumeId: request.params.volumeId,
    });
    const pageIndex = parseMangaPageIndex(request.params.pageIndex);
    const options = parseMangaReaderOptions(request.query);

    if (pageIndex === null) {
      response.status(400).json({error: 'Manga page index is invalid.'});
      return;
    }

    if (options.success === false) {
      response.status(400).json({error: options.error});
      return;
    }

    try {
      const page = await getMangaReaderPage(
        request.params.bookId,
        request.params.volumeId,
        pageIndex,
        options.data.pageLayout,
        options.data.pageTurnDirection,
        options.data.doublePageIncludesCover,
      );
      response.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      response.type(page.contentType).send(page.buffer);
    } catch (error) {
      respondToRouteError({
        error,
        expectedErrors: readerResourceErrorMapping,
        fallbackMessage: 'Failed to load manga page.',
        loggerMessage: 'Failed to load manga page',
        requestLogger,
        response,
      });
    }
  });

  app.get('/api/books/:bookId/manga/volumes/:volumeId/source-pages/:sourcePageIndex', async (request, response) => {
    const requestLogger = getRequestLogger(response).child({
      bookId: request.params.bookId,
      sourcePageIndex: request.params.sourcePageIndex,
      volumeId: request.params.volumeId,
    });
    const sourcePageIndex = parseMangaPageIndex(request.params.sourcePageIndex);

    if (sourcePageIndex === null) {
      response.status(400).json({error: 'Manga source page index is invalid.'});
      return;
    }

    try {
      const page = await getMangaReaderSourcePage(
        request.params.bookId,
        request.params.volumeId,
        sourcePageIndex,
      );
      response.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      response.type(page.contentType).send(page.buffer);
    } catch (error) {
      respondToRouteError({
        error,
        expectedErrors: readerResourceErrorMapping,
        fallbackMessage: 'Failed to load manga source page.',
        loggerMessage: 'Failed to load manga source page',
        requestLogger,
        response,
      });
    }
  });
}
