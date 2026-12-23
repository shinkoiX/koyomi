import type {Express} from 'express';

import {acceptsShelfUpload} from '../../library/companionUpload.js';
import {getShelfFileCompatibilityError} from '../../library/shelfFileCompatibility.js';
import {getShelfById} from '../../library/shelfRepository.js';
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
import {getRequestLogger} from '../../logger.js';
import {scanShelf} from '../../scanning/shelfScanner.js';
import {parseChunkedUploadCreateInput} from '../shelfRequestParsers.js';
import {respondToRouteError} from '../routeErrorResponse.js';
import {parseUploadChunkIndex} from './shelfUploadRouteUtils.js';

const chunkedUploadErrorMappings = [
  {errorClass: ChunkedUploadNotFoundError, statusCode: 404},
  {errorClass: UploadChunkError, statusCode: 400},
  {errorClass: UploadTooLargeError, statusCode: 413},
  {errorClass: UploadInsufficientStorageError, statusCode: 507},
  {errorClass: UploadCapacityError, statusCode: 429},
];

export function registerShelfChunkedUploadRoutes(app: Express) {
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

    if (!acceptsShelfUpload(shelf, parsedInput.data.relativePath, parsedInput.data.size)) {
      requestLogger.warn(
        {bookType: shelf.bookType, requestedRelativePath: parsedInput.data.relativePath},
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
      respondToChunkedUploadError(error, requestLogger, response, 'Failed to create chunked shelf upload session');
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

    const chunkIndex = parseUploadChunkIndex(request.params.chunkIndex);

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
      respondToChunkedUploadError(error, requestLogger, response, 'Failed to save chunked shelf upload chunk');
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
      respondToChunkedUploadError(error, requestLogger, response, 'Failed to complete chunked shelf upload');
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
      await abortChunkedShelfUpload({shelfId: shelf.id, uploadId: request.params.uploadId});
      requestLogger.info('Aborted chunked shelf upload');
      response.status(204).end();
    } catch (error) {
      respondToChunkedUploadError(error, requestLogger, response, 'Failed to abort chunked shelf upload');
    }
  });
}

function respondToChunkedUploadError(
  error: unknown,
  requestLogger: ReturnType<typeof getRequestLogger>,
  response: Parameters<typeof getRequestLogger>[0],
  loggerMessage: string,
) {
  respondToRouteError({
    error,
    expectedErrors: chunkedUploadErrorMappings,
    fallbackMessage: 'Failed to upload file.',
    loggerMessage,
    requestLogger,
    response,
  });
}
