import type {Express} from 'express';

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
import {scanShelf} from '../../scanning/shelfScanner.js';
import {deleteShelfReaderAppearanceSettings} from '../../settings/readerAppearanceSettingsRepository.js';
import {
  EmptyUploadBodyError,
  parseUploadRelativePath,
  previewShelfUploads,
  saveUploadedShelfFile,
  UploadPathError,
} from '../../library/uploadService.js';
import {
  getShelfFileCompatibilityError,
  isShelfFileCompatible,
} from '../../library/shelfFileCompatibility.js';
import {
  createShelfScanFailedNotificationInput,
  createShelfScanNotificationInput,
} from '../../notifications/notificationFormatters.js';
import {parseCreateShelfInput, parseUploadPreviewInput} from '../shelfRequestParsers.js';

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

  app.post(
    '/api/shelves/:shelfId/upload/preview',
    async (request, response) => {
      const requestLogger = getRequestLogger(response).child({shelfId: request.params.shelfId});
      const shelf = getShelfById(request.params.shelfId);

      if (!shelf) {
        requestLogger.warn('Upload preview target shelf not found');
        response.status(404).json({error: 'Shelf not found.'});
        return;
      }

      const parsedInput = parseUploadPreviewInput(request.body);

      if (parsedInput.success === false) {
        response.status(400).json({error: parsedInput.error});
        return;
      }

      const incompatibleItem = parsedInput.data.find((item) => (
        !isShelfFileCompatible(shelf.bookType, item.relativePath)
      ));

      if (incompatibleItem) {
        requestLogger.warn(
          {
            bookType: shelf.bookType,
            relativePath: incompatibleItem.relativePath,
          },
          'Rejected shelf upload preview because the file type is incompatible with the shelf',
        );
        response.status(400).json({error: getShelfFileCompatibilityError(shelf.bookType)});
        return;
      }

      try {
        const preview = await previewShelfUploads({
          candidates: parsedInput.data,
          uploadsPath: shelf.uploadsPath,
        });

        requestLogger.info(
          {
            itemCount: preview.items.length,
            skippedCount: preview.items.filter((item) => item.status === 'skip').length,
            uploadsPath: shelf.uploadsPath,
          },
          'Completed shelf upload preview',
        );
        response.json(preview);
      } catch (error) {
        if (error instanceof UploadPathError) {
          requestLogger.warn({err: error, uploadsPath: shelf.uploadsPath}, 'Rejected shelf upload preview');
        } else {
          requestLogger.error({err: error, uploadsPath: shelf.uploadsPath}, 'Failed shelf upload preview');
        }
        response.status(500).json({error: 'Failed to preview uploads.'});
      }
    },
  );

  app.post(
    '/api/shelves/:shelfId/upload',
    async (request, response) => {
      const requestLogger = getRequestLogger(response).child({shelfId: request.params.shelfId});
      const shelf = getShelfById(request.params.shelfId);

      if (!shelf) {
        requestLogger.warn('Upload target shelf not found');
        response.status(404).json({error: 'Shelf not found.'});
        return;
      }

      const uploadPath = parseUploadRelativePath(
        request.header('x-upload-path'),
        request.header('x-upload-filename'),
      );

      if (uploadPath.success === false) {
        requestLogger.warn(
          {
            uploadFileNameHeader: request.header('x-upload-filename'),
            uploadPathHeader: request.header('x-upload-path'),
          },
          'Rejected shelf upload because the upload path is invalid',
        );
        response.status(400).json({error: uploadPath.error});
        return;
      }

      if (!isShelfFileCompatible(shelf.bookType, uploadPath.relativePath)) {
        requestLogger.warn(
          {
            bookType: shelf.bookType,
            requestedRelativePath: uploadPath.relativePath,
          },
          'Rejected shelf upload because the file type is incompatible with the shelf',
        );
        response.status(400).json({error: getShelfFileCompatibilityError(shelf.bookType)});
        return;
      }

      try {
        requestLogger.info(
          {
            requestedRelativePath: uploadPath.relativePath,
            uploadsPath: shelf.uploadsPath,
          },
          'Started shelf upload',
        );
        const uploadedFile = await saveUploadedShelfFile({
          inputStream: request,
          logger: requestLogger,
          requestedRelativePath: uploadPath.relativePath,
          uploadsPath: shelf.uploadsPath,
        });
        if (request.header('x-defer-scan') !== 'true') {
          await scanShelf(shelf);
        }
        requestLogger.info(
          {
            absolutePath: uploadedFile.absolutePath,
            fileName: uploadedFile.fileName,
            requestedRelativePath: uploadPath.relativePath,
            size: uploadedFile.size,
            status: uploadedFile.status,
            storedPath: uploadedFile.storedPath,
            wasRenamed: uploadedFile.wasRenamed,
          },
          'Completed shelf upload',
        );
        response.status(uploadedFile.status === 'skipped' ? 200 : 201).json({
          fileName: uploadedFile.fileName,
          size: uploadedFile.size,
          status: uploadedFile.status,
          storedPath: uploadedFile.storedPath,
        });
      } catch (error) {
        if (error instanceof UploadPathError || error instanceof EmptyUploadBodyError) {
          requestLogger.warn(
            {
              err: error,
              requestedRelativePath: uploadPath.relativePath,
              uploadsPath: shelf.uploadsPath,
            },
            'Rejected uploaded shelf file',
          );
        } else {
          requestLogger.error(
            {
              err: error,
              requestedRelativePath: uploadPath.relativePath,
              uploadsPath: shelf.uploadsPath,
            },
            'Failed to upload shelf file',
          );
        }
        response.status(500).json({error: 'Failed to upload file.'});
      }
    },
  );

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
      requestLogger.info(
        {
          bookType: shelf.bookType,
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
