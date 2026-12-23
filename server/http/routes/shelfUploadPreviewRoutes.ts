import type {Express} from 'express';

import {
  getShelfFileCompatibilityError,
} from '../../library/shelfFileCompatibility.js';
import {isShelfUploadCompatible} from '../../../shared/library/companionUpload.js';
import {getShelfById} from '../../library/shelfRepository.js';
import {previewShelfUploads, UploadPathError} from '../../library/uploadService.js';
import {getRequestLogger} from '../../logger.js';
import {parseUploadPreviewInput} from '../shelfRequestParsers.js';

export function registerShelfUploadPreviewRoutes(app: Express) {
  app.post('/api/shelves/:shelfId/upload/preview', async (request, response) => {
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

    const incompatibleItem = parsedInput.data.find((item) =>
      !isShelfUploadCompatible(shelf.bookType, item.relativePath));

    if (incompatibleItem) {
      requestLogger.warn(
        {bookType: shelf.bookType, relativePath: incompatibleItem.relativePath},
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
      }

      requestLogger.error({err: error}, 'Failed shelf upload preview');
      response.status(500).json({error: 'Failed to preview uploads.'});
    }
  });
}
