import type {Express} from 'express';

import {broadcastCatalogChanged} from '../../catalog/catalogEvents.js';
import {getRequestLogger} from '../../logger.js';
import {createNotificationRecord} from '../../notificationService.js';
import {
  createShelf,
  deleteShelf,
  DuplicateShelfNameError,
  getShelfById,
  listShelves,
  ShelfNotFoundError,
  updateShelf,
} from '../../library/shelfRepository.js';
import {pruneOutOfScopeShelfBookFiles, scanShelf} from '../../scanning/shelfScanner.js';
import {deleteShelfReaderAppearanceSettings} from '../../settings/readerAppearanceSettingsRepository.js';
import {
  createShelfScanFailedNotificationInput,
  createShelfScanNotificationInput,
} from '../../notifications/notificationFormatters.js';
import {parseCreateShelfInput} from '../shelfRequestParsers.js';

export function registerShelfRoutes(app: Express) {
  app.get('/api/shelves', (_request, response) => {
    response.json(listShelves());
  });

  app.post('/api/shelves', (request, response) => {
    const requestLogger = getRequestLogger(response);
    const parsedInput = parseCreateShelfInput(request.body);

    if (parsedInput.success === false) {
      const {error} = parsedInput;
      response.status(400).json({error});
      return;
    }

    try {
      const shelf = createShelf(parsedInput.data);
      requestLogger.info(
        {
          bookType: shelf.bookType,
          name: shelf.name,
          shelfId: shelf.id,
          uploadsPath: shelf.uploadsPath,
          watchedPath: shelf.watchedPath,
        },
        'Created shelf',
      );
      response.status(201).json(shelf);
    } catch (error) {
      if (error instanceof DuplicateShelfNameError) {
        requestLogger.warn(
          {
            bookType: parsedInput.data.bookType,
            name: parsedInput.data.name,
            uploadsPath: parsedInput.data.uploadsPath,
            watchedPath: parsedInput.data.watchedPath,
          },
          'Rejected shelf creation because the name already exists',
        );
        response.status(409).json({error: error.message});
        return;
      }

      requestLogger.error(
        {
          bookType: parsedInput.data.bookType,
          err: error,
          name: parsedInput.data.name,
          uploadsPath: parsedInput.data.uploadsPath,
          watchedPath: parsedInput.data.watchedPath,
        },
        'Failed to create shelf',
      );
      response.status(500).json({error: 'Failed to create shelf.'});
    }
  });

  app.post('/api/shelves/:shelfId/scan', async (request, response) => {
    const requestLogger = getRequestLogger(response).child({shelfId: request.params.shelfId});
    const shelf = getShelfById(request.params.shelfId);

    if (!shelf) {
      requestLogger.warn('Scan target shelf not found');
      response.status(404).json({error: 'Shelf not found.'});
      return;
    }

    try {
      requestLogger.info({bookType: shelf.bookType}, 'Started scan request');
      const scanResult = await scanShelf(shelf);

      if (request.query.notify !== 'false') {
        createNotificationRecord(createShelfScanNotificationInput(shelf, scanResult));
      }
      response.json(scanResult);
    } catch (error) {
      requestLogger.error({bookType: shelf.bookType, err: error}, 'Failed to scan shelf');
      createNotificationRecord(createShelfScanFailedNotificationInput(shelf, 'Failed to scan shelf.'));
      response.status(500).json({error: 'Failed to scan shelf.'});
    }
  });

  app.put('/api/shelves/:shelfId', (request, response) => {
    const requestLogger = getRequestLogger(response).child({shelfId: request.params.shelfId});
    const parsedInput = parseCreateShelfInput(request.body);

    if (parsedInput.success === false) {
      response.status(400).json({error: parsedInput.error});
      return;
    }

    try {
      const shelf = updateShelf(request.params.shelfId, parsedInput.data);
      const pruned = pruneOutOfScopeShelfBookFiles(shelf);

      if (pruned.deletedFileCount > 0 || pruned.deletedBookCount > 0) {
        broadcastCatalogChanged({shelfId: shelf.id});
      }

      requestLogger.info(
        {
          bookType: shelf.bookType,
          deletedBookCount: pruned.deletedBookCount,
          deletedFileCount: pruned.deletedFileCount,
          name: shelf.name,
          uploadsPath: shelf.uploadsPath,
          watchedPath: shelf.watchedPath,
        },
        'Updated shelf',
      );
      response.json(shelf);
    } catch (error) {
      if (error instanceof DuplicateShelfNameError) {
        requestLogger.warn(
          {
            bookType: parsedInput.data.bookType,
            name: parsedInput.data.name,
            uploadsPath: parsedInput.data.uploadsPath,
            watchedPath: parsedInput.data.watchedPath,
          },
          'Rejected shelf update because the name already exists',
        );
        response.status(409).json({error: error.message});
        return;
      }

      if (error instanceof ShelfNotFoundError) {
        requestLogger.warn('Shelf update target not found');
        response.status(404).json({error: error.message});
        return;
      }

      requestLogger.error(
        {
          bookType: parsedInput.data.bookType,
          err: error,
          name: parsedInput.data.name,
          uploadsPath: parsedInput.data.uploadsPath,
          watchedPath: parsedInput.data.watchedPath,
        },
        'Failed to update shelf',
      );
      response.status(500).json({error: 'Failed to update shelf.'});
    }
  });

  app.delete('/api/shelves/:shelfId', (request, response) => {
    const requestLogger = getRequestLogger(response).child({shelfId: request.params.shelfId});
    try {
      deleteShelf(request.params.shelfId);
      deleteShelfReaderAppearanceSettings(request.params.shelfId);
      requestLogger.info('Deleted shelf');
      response.status(204).end();
    } catch (error) {
      if (error instanceof ShelfNotFoundError) {
        requestLogger.warn('Shelf delete target not found');
        response.status(404).json({error: error.message});
        return;
      }

      requestLogger.error({err: error}, 'Failed to delete shelf');
      response.status(500).json({error: 'Failed to delete shelf.'});
    }
  });
}
