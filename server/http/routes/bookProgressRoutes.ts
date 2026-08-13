import type {Express} from 'express';

import {getCatalogBookById} from '../../books/catalogBookRepository.js';
import {broadcastCatalogChanged} from '../../catalog/catalogEvents.js';
import {getCurrentReadingProgress} from '../../library/readingProgressQueryService.js';
import {parseReadingProgressInput} from '../../library/readingProgressRequest.js';
import {
  ReadingProgressRevisionConflictError,
  ReadingProgressWriteConflictError,
  saveReadingProgress,
} from '../../library/readingProgressService.js';
import {getRequestLogger} from '../../logger.js';

export function registerBookProgressRoutes(app: Express) {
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

      if (error instanceof ReadingProgressWriteConflictError) {
        requestLogger.warn('Rejected reading progress because a newer position exists');
        response.status(409).json({error: error.message});
        return;
      }

      requestLogger.error({err: error}, 'Failed to save reading progress');
      response.status(500).json({error: 'Failed to save reading progress.'});
    }
  });
}
