import type {Express} from 'express';

import {deleteLibraryBook} from '../../books/bookDeletionService.js';
import {BookNotFoundError} from '../../books/bookRepository.js';
import {searchCatalogBooks} from '../../books/catalogBookRepository.js';
import {getBookDetail} from '../../catalogService.js';
import {getRequestLogger} from '../../logger.js';
import {parseDeleteBookInput} from '../bookRequestParsers.js';

export function registerBookCatalogRoutes(app: Express) {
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
}
