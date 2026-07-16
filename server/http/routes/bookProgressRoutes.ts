import type {Express} from 'express';

import {getCatalogBookById} from '../../books/catalogBookRepository.js';
import {broadcastCatalogChanged} from '../../catalog/catalogEvents.js';
import {getReadingProgress} from '../../library/readingProgressRepository.js';
import {parseReadingProgressInput} from '../../library/readingProgressRequest.js';
import {saveReadingProgress} from '../../library/readingProgressService.js';

export function registerBookProgressRoutes(app: Express) {
  app.get('/api/books/:bookId/progress', (request, response) => {
    response.json(getReadingProgress(request.params.bookId));
  });

  app.put('/api/books/:bookId/progress', (request, response) => {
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

    const savedProgress = saveReadingProgress(parsedInput.data);

    if (savedProgress.completionChanged || savedProgress.volumeCompletionChanged) {
      broadcastCatalogChanged({shelfId: book.shelfId});
    }
    response.json(savedProgress.progress);
  });
}
