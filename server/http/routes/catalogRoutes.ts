import type {Express} from 'express';

import {streamCatalogEvents} from '../../catalog/catalogEvents.js';
import {
  getLibraryCatalog,
  getShelfCollectionCoverPreviewBatch,
  getShelfCollectionDetail,
  getShelfCoverPreviewBatch,
} from '../../catalogService.js';
import {getRequestLogger} from '../../logger.js';
import {getShelfById} from '../../library/shelfRepository.js';
import {parseCoverBatchCount, parseExcludedCoverQuery} from '../catalogRequestParsers.js';
import {browseDirectories} from '../directoryBrowser.js';
import {
  getPathQueryValue,
  parseShelfPathInput,
} from '../shelfRequestParsers.js';

export function registerCatalogRoutes(app: Express) {
  app.get('/api/health', (_request, response) => {
    response.json({status: 'ok'});
  });

  app.get('/api/catalog', (_request, response) => {
    response.json(getLibraryCatalog());
  });

  app.get('/api/catalog/events', (_request, response) => {
    streamCatalogEvents(response);
  });

  app.get('/api/directories', (request, response) => {
    const requestLogger = getRequestLogger(response);
    const parsedPath = parseShelfPathInput(getPathQueryValue(request.query.path), {allowEmpty: true});

    if (parsedPath.success === false) {
      response.status(400).json({error: parsedPath.error});
      return;
    }

    try {
      response.json(browseDirectories(parsedPath.absolutePath));
    } catch (error) {
      requestLogger.error({absolutePath: parsedPath.absolutePath, err: error}, 'Failed to browse directories');
      response.status(500).json({error: 'Failed to browse directories.'});
    }
  });

  app.get('/api/shelves/:shelfId/collections/:collectionId', (request, response) => {
    const shelf = getShelfById(request.params.shelfId);

    if (!shelf) {
      response.status(404).json({error: 'Shelf not found.'});
      return;
    }

    const collection = getShelfCollectionDetail(request.params.shelfId, request.params.collectionId);

    if (!collection) {
      response.status(404).json({error: 'Collection not found.'});
      return;
    }

    response.json(collection);
  });

  app.get('/api/shelves/:shelfId/covers', (request, response) => {
    const parsedCount = parseCoverBatchCount(request.query.count, {defaultCount: 4, maxCount: 24});

    if (parsedCount.success === false) {
      response.status(400).json({error: parsedCount.error});
      return;
    }

    const coverBatch = getShelfCoverPreviewBatch(
      request.params.shelfId,
      parsedCount.count,
      parseExcludedCoverQuery(request.query.excludeCover),
    );

    if (!coverBatch) {
      response.status(404).json({error: 'Shelf not found.'});
      return;
    }

    response.json(coverBatch);
  });

  app.get('/api/shelves/:shelfId/collections/:collectionId/covers', (request, response) => {
    const parsedCount = parseCoverBatchCount(request.query.count, {defaultCount: 1, maxCount: 6});

    if (parsedCount.success === false) {
      response.status(400).json({error: parsedCount.error});
      return;
    }

    const coverBatch = getShelfCollectionCoverPreviewBatch(
      request.params.shelfId,
      request.params.collectionId,
      parsedCount.count,
    );

    if (!coverBatch) {
      response.status(404).json({error: 'Collection not found.'});
      return;
    }

    response.json(coverBatch);
  });
}
