import type {Express} from 'express';

import {streamCatalogEvents} from '../../catalog/catalogEvents.js';
import {
  getCurrentReadingBook,
  getFavoriteCatalogPage,
  getHomeCatalog,
  getLibraryCatalog,
  getLibraryCatalogPage,
  getSettingsShelfCards,
  getShelfCatalogPage,
  getShelfCollectionCoverPreviewBatch,
  getShelfCollectionDetail,
  getShelfCoverPreviewBatch,
} from '../../catalogService.js';
import {getRequestLogger} from '../../logger.js';
import {getShelfById} from '../../library/shelfRepository.js';
import {LibraryPathOutsideRootsError} from '../../library/libraryPathPolicy.js';
import {parseCoverBatchCount, parseExcludedCoverQuery} from '../catalogRequestParsers.js';
import {browseDirectories} from '../directoryBrowser.js';
import {signMediaUrlsInPayload} from '../mediaRedirect.js';
import {
  getPathQueryValue,
  parseShelfPathInput,
} from '../shelfRequestParsers.js';

export function registerCatalogRoutes(app: Express) {
  app.get('/api/catalog', (request, response) => {
    response.json(signMediaUrlsInPayload(request, getLibraryCatalog()));
  });

  app.get('/api/catalog/home', (request, response) => {
    response.json(signMediaUrlsInPayload(request, getHomeCatalog()));
  });

  app.get('/api/catalog/current-reading', (request, response) => {
    response.json(signMediaUrlsInPayload(request, getCurrentReadingBook()));
  });

  app.get('/api/catalog/library', (request, response) => {
    const pagination = parsePaginationQuery(request.query);

    response.json(signMediaUrlsInPayload(request, getLibraryCatalogPage(pagination.offset, pagination.limit)));
  });

  app.get('/api/catalog/favorites', (request, response) => {
    const pagination = parsePaginationQuery(request.query);

    response.json(signMediaUrlsInPayload(request, getFavoriteCatalogPage(pagination.offset, pagination.limit)));
  });

  app.get('/api/catalog/settings/shelves', (request, response) => {
    response.json(signMediaUrlsInPayload(request, getSettingsShelfCards()));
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
      if (error instanceof LibraryPathOutsideRootsError) {
        response.status(400).json({error: error.message});
        return;
      }

      requestLogger.error({err: error}, 'Failed to browse directories');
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

    response.json(signMediaUrlsInPayload(request, collection));
  });

  app.get('/api/shelves/:shelfId/catalog', (request, response) => {
    const pagination = parsePaginationQuery(request.query);
    const shelfCatalog = getShelfCatalogPage(request.params.shelfId, pagination.offset, pagination.limit);

    if (!shelfCatalog) {
      response.status(404).json({error: 'Shelf not found.'});
      return;
    }

    response.json(signMediaUrlsInPayload(request, shelfCatalog));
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

    response.json(signMediaUrlsInPayload(request, coverBatch));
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

    response.json(signMediaUrlsInPayload(request, coverBatch));
  });
}

function parsePaginationQuery(query: {limit?: unknown; offset?: unknown}) {
  const requestedOffset = typeof query.offset === 'string' ? Number(query.offset) : 0;
  const requestedLimit = typeof query.limit === 'string' ? Number(query.limit) : 30;

  return {
    limit: Number.isFinite(requestedLimit) ? requestedLimit : 30,
    offset: Number.isFinite(requestedOffset) ? requestedOffset : 0,
  };
}
