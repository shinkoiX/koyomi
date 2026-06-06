import type {Express} from 'express';

import {getRequestLogger} from '../../logger.js';
import {
  applyMetadataScrapeCandidate,
  createMetadataScrapeJob,
  getMetadataJob,
  listMetadataJobs,
  listMetadataBooks,
  listMetadataScrapeSources,
  MetadataBookNotFoundError,
  searchMetadataScrapeCandidates,
  UnsupportedMetadataScrapeSourceError,
  updateMetadataBook,
} from '../../metadataService.js';
import {
  parseEditableBookMetadataInput,
  parseMetadataCandidateApplyInput,
  parseMetadataCandidateSearchInput,
  parseMetadataScrapeInput,
} from '../metadataRequestParsers.js';

export function registerMetadataRoutes(app: Express) {
  app.get('/api/metadata/books', (_request, response) => {
    response.json({
      books: listMetadataBooks(),
      sources: listMetadataScrapeSources(),
    });
  });

  app.post('/api/metadata/scrape', async (request, response) => {
    const requestLogger = getRequestLogger(response);
    const parsedInput = parseMetadataScrapeInput(request.body);

    if (parsedInput.success === false) {
      response.status(400).json({error: parsedInput.error});
      return;
    }

    try {
      response.json(createMetadataScrapeJob(parsedInput.data));
    } catch (error) {
      if (error instanceof UnsupportedMetadataScrapeSourceError) {
        requestLogger.warn({sourceId: parsedInput.data.sourceId}, 'Rejected unsupported metadata source');
        response.status(400).json({error: error.message});
        return;
      }

      requestLogger.error({err: error, sourceId: parsedInput.data.sourceId}, 'Failed to scrape metadata');
      response.status(500).json({error: 'Failed to scrape metadata.'});
    }
  });

  app.get('/api/metadata/jobs', (_request, response) => {
    response.json({jobs: listMetadataJobs()});
  });

  app.get('/api/metadata/jobs/:jobId', (request, response) => {
    const job = getMetadataJob(request.params.jobId);

    if (!job) {
      response.status(404).json({error: 'Metadata scrape job was not found.'});
      return;
    }

    response.json({job});
  });

  app.post('/api/metadata/candidates', async (request, response) => {
    const requestLogger = getRequestLogger(response);
    const parsedInput = parseMetadataCandidateSearchInput(request.body);

    if (parsedInput.success === false) {
      response.status(400).json({error: parsedInput.error});
      return;
    }

    try {
      response.json({
        candidates: await searchMetadataScrapeCandidates(parsedInput.data),
      });
    } catch (error) {
      if (error instanceof UnsupportedMetadataScrapeSourceError) {
        requestLogger.warn({sourceId: parsedInput.data.sourceId}, 'Rejected unsupported metadata candidate source');
        response.status(400).json({error: error.message});
        return;
      }

      if (error instanceof MetadataBookNotFoundError) {
        requestLogger.warn({bookFileId: parsedInput.data.bookFileId}, 'Metadata candidate target not found');
        response.status(404).json({error: error.message});
        return;
      }

      requestLogger.error({err: error, sourceId: parsedInput.data.sourceId}, 'Failed to search metadata candidates');
      response.status(500).json({error: 'Failed to search metadata candidates.'});
    }
  });

  app.post('/api/metadata/books/:bookFileId/apply-candidate', (request, response) => {
    const requestLogger = getRequestLogger(response).child({bookFileId: request.params.bookFileId});
    const parsedInput = parseMetadataCandidateApplyInput(request.body);

    if (parsedInput.success === false) {
      response.status(400).json({error: parsedInput.error});
      return;
    }

    try {
      response.json(applyMetadataScrapeCandidate({
        bookFileId: request.params.bookFileId,
        candidate: parsedInput.data.candidate,
        sourceId: parsedInput.data.sourceId,
      }));
    } catch (error) {
      if (error instanceof UnsupportedMetadataScrapeSourceError) {
        requestLogger.warn({sourceId: parsedInput.data.sourceId}, 'Rejected unsupported metadata candidate apply source');
        response.status(400).json({error: error.message});
        return;
      }

      if (error instanceof MetadataBookNotFoundError) {
        requestLogger.warn('Metadata candidate apply target not found');
        response.status(404).json({error: error.message});
        return;
      }

      requestLogger.error({err: error, sourceId: parsedInput.data.sourceId}, 'Failed to apply metadata candidate');
      response.status(500).json({error: 'Failed to apply metadata candidate.'});
    }
  });

  app.put('/api/metadata/books/:bookFileId', (request, response) => {
    const requestLogger = getRequestLogger(response).child({bookFileId: request.params.bookFileId});
    const parsedInput = parseEditableBookMetadataInput(request.body);

    if (parsedInput.success === false) {
      response.status(400).json({error: parsedInput.error});
      return;
    }

    try {
      response.json(updateMetadataBook(request.params.bookFileId, parsedInput.data));
    } catch (error) {
      if (error instanceof MetadataBookNotFoundError) {
        requestLogger.warn('Metadata book update target not found');
        response.status(404).json({error: error.message});
        return;
      }

      requestLogger.error({err: error}, 'Failed to update metadata book');
      response.status(500).json({error: 'Failed to update metadata book.'});
    }
  });
}
