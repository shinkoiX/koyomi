import type {Express, Request, Response} from 'express';

import {getCatalogBookById} from '../../books/catalogBookRepository.js';
import {broadcastCatalogChanged} from '../../catalog/catalogEvents.js';
import {clearBookCompleted, markBookCompleted} from '../../library/completedBookRepository.js';
import {addFavoriteBook, removeFavoriteBook} from '../../library/favoriteBookRepository.js';
import {
  clearAllMangaVolumesCompleted,
  clearMangaVolumesCompleted,
  markAllMangaVolumesCompleted,
  markMangaVolumesCompleted,
} from '../../manga/mangaVolumeCompletionService.js';
import {parseMangaVolumeCompletionInput} from '../bookRequestParsers.js';

export function registerBookStateRoutes(app: Express) {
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

      broadcastCompletionChange(change, book.shelfId);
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
      const change = clearAllMangaVolumesCompleted(book.id);

      if (!change) {
        response.status(422).json({error: 'This manga does not contain readable volumes.'});
        return;
      }

      broadcastCompletionChange(change, book.shelfId);
      response.status(204).end();
      return;
    }

    if (clearBookCompleted(book.id)) {
      broadcastCatalogChanged({shelfId: book.shelfId});
    }
    response.status(204).end();
  });

  app.put('/api/books/:bookId/manga/volumes/:volumeId/completion', (request, response) => {
    updateMangaVolumeCompletion(request, response, 'complete');
  });

  app.delete('/api/books/:bookId/manga/volumes/:volumeId/completion', (request, response) => {
    updateMangaVolumeCompletion(request, response, 'clear');
  });
}

function updateMangaVolumeCompletion(
  request: Request<{bookId: string; volumeId: string}>,
  response: Response,
  operation: 'clear' | 'complete',
) {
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

  const updateCompletion = operation === 'complete'
    ? markMangaVolumesCompleted
    : clearMangaVolumesCompleted;
  const change = updateCompletion(book.id, request.params.volumeId, parsedInput.data.scope);

  if (!change) {
    response.status(404).json({error: 'Manga volume not found.'});
    return;
  }

  broadcastCompletionChange(change, book.shelfId);
  response.status(204).end();
}

function broadcastCompletionChange(
  change: {bookCompletionChanged: boolean; volumeCompletionChanged: boolean},
  shelfId: string,
) {
  if (change.bookCompletionChanged || change.volumeCompletionChanged) {
    broadcastCatalogChanged({shelfId});
  }
}
