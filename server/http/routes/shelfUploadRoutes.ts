import type {Express, Response} from 'express';
import type {Logger} from 'pino';

import {
  ChunkedUploadNotFoundError,
  UploadChunkError,
  abortChunkedShelfUpload,
  completeChunkedShelfUpload,
  createChunkedShelfUpload,
  saveChunkedShelfUploadChunk,
} from '../../library/uploadChunkService.js';
import {
  UploadCapacityError,
  UploadInsufficientStorageError,
  UploadTooLargeError,
} from '../../library/uploadLimits.js';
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
import {getShelfById} from '../../library/shelfRepository.js';
import {getRequestLogger} from '../../logger.js';
import {scanShelf} from '../../scanning/shelfScanner.js';
import {parseChunkedUploadCreateInput, parseUploadPreviewInput} from '../shelfRequestParsers.js';

export function registerShelfUploadRoutes(app: Express) {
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
          requestLogger.warn({err: error}, 'Rejected shelf upload preview');
          response.status(400).json({error: error.message});
          return;
        } else {
          requestLogger.error({err: error}, 'Failed shelf upload preview');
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
          expectedSizeBytes: getExpectedUploadSize(request.header('content-length')),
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
            fileName: uploadedFile.fileName,
            size: uploadedFile.size,
            status: uploadedFile.status,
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
        if (error instanceof UploadTooLargeError) {
          requestLogger.warn({err: error}, 'Rejected oversized shelf upload');
          response.status(413).json({error: error.message});
          return;
        }

        if (error instanceof UploadInsufficientStorageError) {
          requestLogger.warn({err: error}, 'Rejected shelf upload because storage is insufficient');
          response.status(507).json({error: error.message});
          return;
        }

        if (error instanceof UploadPathError || error instanceof EmptyUploadBodyError) {
          requestLogger.warn({err: error}, 'Rejected uploaded shelf file');
          response.status(400).json({error: error.message});
          return;
        } else {
          requestLogger.error({err: error}, 'Failed to upload shelf file');
        }
        response.status(500).json({error: 'Failed to upload file.'});
      }
    },
  );

  app.post('/api/shelves/:shelfId/upload/chunked', async (request, response) => {
    const requestLogger = getRequestLogger(response).child({shelfId: request.params.shelfId});
    const shelf = getShelfById(request.params.shelfId);

    if (!shelf) {
      requestLogger.warn('Chunked upload target shelf not found');
      response.status(404).json({error: 'Shelf not found.'});
      return;
    }

    const parsedInput = parseChunkedUploadCreateInput(request.body);

    if (parsedInput.success === false) {
      response.status(400).json({error: parsedInput.error});
      return;
    }

    if (!isShelfFileCompatible(shelf.bookType, parsedInput.data.relativePath)) {
      requestLogger.warn(
        {
          bookType: shelf.bookType,
          requestedRelativePath: parsedInput.data.relativePath,
        },
        'Rejected chunked shelf upload because the file type is incompatible with the shelf',
      );
      response.status(400).json({error: getShelfFileCompatibilityError(shelf.bookType)});
      return;
    }

    try {
      const session = await createChunkedShelfUpload({
        requestedRelativePath: parsedInput.data.relativePath,
        shelfId: shelf.id,
        totalSize: parsedInput.data.size,
        uploadsPath: shelf.uploadsPath,
      });

      requestLogger.info(
        {
          chunkCount: session.chunkCount,
          chunkSizeBytes: session.chunkSizeBytes,
          requestedRelativePath: parsedInput.data.relativePath,
          size: parsedInput.data.size,
          uploadId: session.uploadId,
        },
        'Created chunked shelf upload session',
      );
      response.status(201).json(session);
    } catch (error) {
      respondToChunkedUploadError({
        error,
        fallbackMessage: 'Failed to upload file.',
        loggerMessage: 'Failed to create chunked shelf upload session',
        requestLogger,
        response,
      });
    }
  });

  app.put('/api/shelves/:shelfId/upload/chunked/:uploadId/chunks/:chunkIndex', async (request, response) => {
    const requestLogger = getRequestLogger(response).child({
      chunkIndex: request.params.chunkIndex,
      shelfId: request.params.shelfId,
      uploadId: request.params.uploadId,
    });
    const shelf = getShelfById(request.params.shelfId);

    if (!shelf) {
      requestLogger.warn('Chunked upload target shelf not found');
      response.status(404).json({error: 'Shelf not found.'});
      return;
    }

    const chunkIndex = parseChunkIndex(request.params.chunkIndex);

    if (chunkIndex === null) {
      response.status(400).json({error: 'Upload chunk index is invalid.'});
      return;
    }

    try {
      await saveChunkedShelfUploadChunk({
        chunkIndex,
        inputStream: request,
        shelfId: shelf.id,
        uploadId: request.params.uploadId,
      });

      requestLogger.info('Saved chunked shelf upload chunk');
      response.status(204).end();
    } catch (error) {
      respondToChunkedUploadError({
        error,
        fallbackMessage: 'Failed to upload file.',
        loggerMessage: 'Failed to save chunked shelf upload chunk',
        requestLogger,
        response,
      });
    }
  });

  app.post('/api/shelves/:shelfId/upload/chunked/:uploadId/complete', async (request, response) => {
    const requestLogger = getRequestLogger(response).child({
      shelfId: request.params.shelfId,
      uploadId: request.params.uploadId,
    });
    const shelf = getShelfById(request.params.shelfId);

    if (!shelf) {
      requestLogger.warn('Chunked upload target shelf not found');
      response.status(404).json({error: 'Shelf not found.'});
      return;
    }

    try {
      const uploadedFile = await completeChunkedShelfUpload({
        logger: requestLogger,
        shelfId: shelf.id,
        uploadId: request.params.uploadId,
        uploadsPath: shelf.uploadsPath,
      });

      if (request.header('x-defer-scan') !== 'true') {
        await scanShelf(shelf);
      }

      requestLogger.info(
        {
          fileName: uploadedFile.fileName,
          size: uploadedFile.size,
          status: uploadedFile.status,
          wasRenamed: uploadedFile.wasRenamed,
        },
        'Completed chunked shelf upload',
      );
      response.status(uploadedFile.status === 'skipped' ? 200 : 201).json({
        fileName: uploadedFile.fileName,
        size: uploadedFile.size,
        status: uploadedFile.status,
        storedPath: uploadedFile.storedPath,
      });
    } catch (error) {
      respondToChunkedUploadError({
        error,
        fallbackMessage: 'Failed to upload file.',
        loggerMessage: 'Failed to complete chunked shelf upload',
        requestLogger,
        response,
      });
    }
  });

  app.delete('/api/shelves/:shelfId/upload/chunked/:uploadId', async (request, response) => {
    const requestLogger = getRequestLogger(response).child({
      shelfId: request.params.shelfId,
      uploadId: request.params.uploadId,
    });
    const shelf = getShelfById(request.params.shelfId);

    if (!shelf) {
      requestLogger.warn('Chunked upload target shelf not found');
      response.status(404).json({error: 'Shelf not found.'});
      return;
    }

    try {
      await abortChunkedShelfUpload({
        shelfId: shelf.id,
        uploadId: request.params.uploadId,
      });

      requestLogger.info('Aborted chunked shelf upload');
      response.status(204).end();
    } catch (error) {
      respondToChunkedUploadError({
        error,
        fallbackMessage: 'Failed to upload file.',
        loggerMessage: 'Failed to abort chunked shelf upload',
        requestLogger,
        response,
      });
    }
  });
}

function parseChunkIndex(value: string) {
  const chunkIndex = Number(value);

  if (!Number.isSafeInteger(chunkIndex) || chunkIndex < 0) {
    return null;
  }

  return chunkIndex;
}

function respondToChunkedUploadError(input: {
  error: unknown;
  fallbackMessage: string;
  loggerMessage: string;
  requestLogger: Logger;
  response: Response;
}) {
  if (input.error instanceof ChunkedUploadNotFoundError) {
    input.requestLogger.warn({err: input.error}, input.loggerMessage);
    input.response.status(404).json({error: input.error.message});
    return;
  }

  if (input.error instanceof UploadChunkError) {
    input.requestLogger.warn({err: input.error}, input.loggerMessage);
    input.response.status(400).json({error: input.error.message});
    return;
  }

  if (input.error instanceof UploadTooLargeError) {
    input.requestLogger.warn({err: input.error}, input.loggerMessage);
    input.response.status(413).json({error: input.error.message});
    return;
  }

  if (input.error instanceof UploadInsufficientStorageError) {
    input.requestLogger.warn({err: input.error}, input.loggerMessage);
    input.response.status(507).json({error: input.error.message});
    return;
  }

  if (input.error instanceof UploadCapacityError) {
    input.requestLogger.warn({err: input.error}, input.loggerMessage);
    input.response.status(429).json({error: input.error.message});
    return;
  }

  input.requestLogger.error({err: input.error}, input.loggerMessage);
  input.response.status(500).json({error: input.fallbackMessage});
}

function getExpectedUploadSize(contentLength: string | undefined) {
  const size = Number(contentLength);
  return Number.isSafeInteger(size) && size >= 0 ? size : undefined;
}
