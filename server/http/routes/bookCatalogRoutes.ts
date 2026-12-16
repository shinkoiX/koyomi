import type {Express} from 'express';

import {deleteLibraryBook} from '../../books/bookDeletionService.js';
import {
  BookDownloadNotFoundError,
  createBookDownloadArchive,
  createDirectoryVolumeDownloadArchive,
  getBookDownload,
  getMangaVolumeDownload,
} from '../../books/bookDownloadService.js';
import {BookNotFoundError} from '../../books/bookRepository.js';
import {searchCatalogBooks} from '../../books/catalogBookRepository.js';
import {getBookDetail} from '../../catalogService.js';
import {getRequestLogger} from '../../logger.js';
import {parseDeleteBookInput} from '../bookRequestParsers.js';
import {signMediaUrlsInPayload} from '../mediaRedirect.js';

export function registerBookCatalogRoutes(app: Express) {
  app.get('/api/books/search', (request, response) => {
    const query = typeof request.query.q === 'string' ? request.query.q : '';
    const requestedLimit = typeof request.query.limit === 'string' ? Number(request.query.limit) : 8;
    const limit = Number.isFinite(requestedLimit) ? requestedLimit : 8;

    response.json(signMediaUrlsInPayload(request, searchCatalogBooks(query, limit)));
  });

  app.get('/api/books/:bookId/download', (request, response) => {
    const requestLogger = getRequestLogger(response).child({bookId: request.params.bookId});

    try {
      const download = getBookDownload(request.params.bookId);

      if (download.files.length === 1 && !download.files[0].isDirectory) {
        const [file] = download.files;
        response.download(file.absolutePath, file.fileName, (error) => {
          if (!error) {
            return;
          }

          requestLogger.error({err: error}, 'Failed to download book');

          if (response.headersSent) {
            response.destroy(error);
          } else {
            response.status(500).json({error: 'Failed to download book.'});
          }
        });
        return;
      }

      if (request.method === 'HEAD') {
        response.attachment(download.archiveFileName);
        response.end();
        return;
      }

      const archiveStream = createBookDownloadArchive(download);
      response.attachment(download.archiveFileName);
      archiveStream.on('error', (error) => {
        requestLogger.error({err: error}, 'Failed to archive book download');
        response.destroy(error);
      });
      archiveStream.pipe(response);
    } catch (error) {
      if (error instanceof BookDownloadNotFoundError) {
        response.status(404).json({error: error.message});
        return;
      }

      requestLogger.error({err: error}, 'Failed to prepare book download');
      response.status(500).json({error: 'Failed to download book.'});
    }
  });

  app.get('/api/books/:bookId/manga/volumes/:volumeId/download', (request, response) => {
    const requestLogger = getRequestLogger(response).child({
      bookId: request.params.bookId,
      volumeId: request.params.volumeId,
    });

    try {
      const download = getMangaVolumeDownload(request.params.bookId, request.params.volumeId);

      if (download.isDirectory) {
        if (request.method === 'HEAD') {
          response.attachment(download.archiveFileName);
          response.end();
          return;
        }

        const archiveStream = createDirectoryVolumeDownloadArchive(download.absolutePath);
        response.attachment(download.archiveFileName);
        archiveStream.on('error', (error) => {
          requestLogger.error({err: error}, 'Failed to archive manga volume download');
          response.destroy(error);
        });
        archiveStream.pipe(response);
        return;
      }

      response.download(download.absolutePath, download.fileName, (error) => {
        if (!error) {
          return;
        }

        requestLogger.error({err: error}, 'Failed to download manga volume');

        if (response.headersSent) {
          response.destroy(error);
        } else {
          response.status(500).json({error: 'Failed to download manga volume.'});
        }
      });
    } catch (error) {
      if (error instanceof BookDownloadNotFoundError) {
        response.status(404).json({error: error.message});
        return;
      }

      requestLogger.error({err: error}, 'Failed to prepare manga volume download');
      response.status(500).json({error: 'Failed to download manga volume.'});
    }
  });

  app.get('/api/books/:bookId', (request, response) => {
    const book = getBookDetail(request.params.bookId);

    if (!book) {
      response.status(404).json({error: 'Book not found.'});
      return;
    }

    response.json(signMediaUrlsInPayload(request, book));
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
}
