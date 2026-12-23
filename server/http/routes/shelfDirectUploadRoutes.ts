import type {Express} from 'express';

import {acceptsShelfUpload} from '../../library/companionUpload.js';
import {getShelfFileCompatibilityError} from '../../library/shelfFileCompatibility.js';
import {getShelfById} from '../../library/shelfRepository.js';
import {
  UploadInsufficientStorageError,
  UploadTooLargeError,
} from '../../library/uploadLimits.js';
import {
  EmptyUploadBodyError,
  parseUploadRelativePath,
  saveUploadedShelfFile,
  UploadPathError,
} from '../../library/uploadService.js';
import {getRequestLogger} from '../../logger.js';
import {scanShelf} from '../../scanning/shelfScanner.js';
import {respondToRouteError} from '../routeErrorResponse.js';
import {getExpectedUploadSize} from './shelfUploadRouteUtils.js';

const directUploadErrorMappings = [
  {errorClass: UploadTooLargeError, statusCode: 413},
  {errorClass: UploadInsufficientStorageError, statusCode: 507},
  {errorClass: UploadPathError, statusCode: 400},
  {errorClass: EmptyUploadBodyError, statusCode: 400},
];

export function registerShelfDirectUploadRoutes(app: Express) {
  app.post('/api/shelves/:shelfId/upload', async (request, response) => {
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

    if (!acceptsShelfUpload(shelf, uploadPath.relativePath)) {
      requestLogger.warn(
        {bookType: shelf.bookType, requestedRelativePath: uploadPath.relativePath},
        'Rejected shelf upload because the file type is incompatible with the shelf',
      );
      response.status(400).json({error: getShelfFileCompatibilityError(shelf.bookType)});
      return;
    }

    try {
      requestLogger.info(
        {requestedRelativePath: uploadPath.relativePath, uploadsPath: shelf.uploadsPath},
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
      respondToRouteError({
        error,
        expectedErrors: directUploadErrorMappings,
        fallbackMessage: 'Failed to upload file.',
        loggerMessage: 'Failed to upload shelf file',
        requestLogger,
        response,
      });
    }
  });
}
