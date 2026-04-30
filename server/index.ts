import express from 'express';
import fs from 'node:fs';
import path from 'node:path';

import {loadDotEnvFile} from './env.js';
import {
  getPluginSettings,
  getReaderCacheSettings,
  getReaderSelectionMenuSettings,
  updatePluginSettings,
  updateReaderCacheSettings,
  updateReaderSelectionMenuSettings,
} from './appSettingsRepository.js';
import {getCatalogBookById, searchCatalogBooks} from './bookRepository.js';
import {getLibraryCatalog, getShelfCollectionDetail} from './catalogService.js';
import {coverAssetsDirectoryPath, coverAssetsPublicPath} from './dataPaths.js';
import {
  getBookChapters,
  getReaderBook,
  getReaderResource,
  ReaderBookUnavailableError,
  ReaderResourceUnavailableError,
} from './epubReaderService.js';
import {addFavoriteBook} from './favoriteBookRepository.js';
import {getRequestLogger, logger, requestLoggingMiddleware} from './logger.js';
import {
  applyMetadataScrapeCandidate,
  listMetadataBooks,
  listMetadataScrapeSources,
  MetadataBookNotFoundError,
  scrapeMetadata,
  searchMetadataScrapeCandidates,
  UnsupportedMetadataScrapeSourceError,
  updateMetadataBook,
} from './metadataService.js';
import {
  appRootPath,
  toAbsoluteClientPath,
  toClientPath,
  toStoredRelativePath,
} from './pathUtils.js';
import {
  createShelf,
  deleteShelf,
  DuplicateShelfNameError,
  getShelfById,
  listShelves,
  ShelfNotFoundError,
  updateShelf,
} from './shelfRepository.js';
import {scanShelf, UnsupportedShelfScanError} from './shelfScanner.js';
import {
  type PluginSettingsRecord,
  type ReaderSelectionMenuActionId,
  type EditableBookMetadata,
  type MetadataScrapeCandidateRecord,
  type MetadataScrapeSourceId,
  type ReaderCacheSettingsRecord,
  type ReaderSelectionMenuSettingsRecord,
  type TranslationSettingsInputRecord,
  shelfBookTypes,
  type CreateShelfInput,
  type DirectoryBrowseResult,
  type ShelfBookType,
  type UpdateShelfInput,
} from './types.js';
import {listPluginDescriptors} from './pluginRegistry.js';
import {
  getRakutenBooksConfigStatus,
  InvalidPluginConfigError,
  MissingSecretKeyError,
  rakutenBooksPluginId,
  updateRakutenBooksConfig,
} from './pluginConfigRepository.js';
import {
  getTranslationSettingsStatus,
  InvalidTranslationSettingsError,
  MissingSecretKeyError as MissingTranslationSecretKeyError,
  updateTranslationSettings,
} from './translationSettingsRepository.js';
import {streamReaderSelectionTranslation} from './translationService.js';
import {getReadingProgress, upsertReadingProgress} from './readingProgressRepository.js';
import {parseReadingProgressInput} from './readingProgressRequest.js';
import {
  EmptyUploadBodyError,
  parseUploadRelativePath,
  saveUploadedShelfFile,
  UploadPathError,
} from './uploadService.js';

loadDotEnvFile();

const serverPort = Number(process.env.PORT ?? process.env.SERVER_PORT ?? 4000);
const serverHost = process.env.HOST ?? process.env.SERVER_HOST ?? '127.0.0.1';
const app = express();
const clientDistPath = path.resolve(process.cwd(), 'dist');
const clientIndexPath = path.join(clientDistPath, 'index.html');

app.use('/api', requestLoggingMiddleware);
app.use(express.json());
fs.mkdirSync(coverAssetsDirectoryPath, {recursive: true});
app.use(
  coverAssetsPublicPath,
  express.static(coverAssetsDirectoryPath, {
    fallthrough: false,
    immutable: true,
    index: false,
    maxAge: '1y',
  }),
);

app.get('/api/health', (_request, response) => {
  response.json({status: 'ok'});
});

app.get('/api/shelves', (_request, response) => {
  response.json(listShelves());
});

app.get('/api/catalog', (_request, response) => {
  response.json(getLibraryCatalog());
});

app.get('/api/settings/reader-cache', (_request, response) => {
  response.json(getReaderCacheSettings());
});

app.put('/api/settings/reader-cache', (request, response) => {
  const parsedInput = parseReaderCacheSettingsInput(request.body);

  if (parsedInput.success === false) {
    response.status(400).json({error: parsedInput.error});
    return;
  }

  response.json(updateReaderCacheSettings(parsedInput.data));
});

app.get('/api/settings/reader-selection-menu', (_request, response) => {
  response.json(getReaderSelectionMenuSettings());
});

app.put('/api/settings/reader-selection-menu', (request, response) => {
  const parsedInput = parseReaderSelectionMenuSettingsInput(request.body);

  if (parsedInput.success === false) {
    response.status(400).json({error: parsedInput.error});
    return;
  }

  response.json(updateReaderSelectionMenuSettings(parsedInput.data));
});

app.get('/api/settings/translation', (_request, response) => {
  response.json(getTranslationSettingsStatus());
});

app.put('/api/settings/translation', (request, response) => {
  const requestLogger = getRequestLogger(response);
  const parsedInput = parseTranslationSettingsInput(request.body);

  if (parsedInput.success === false) {
    response.status(400).json({error: parsedInput.error});
    return;
  }

  try {
    response.json(updateTranslationSettings(parsedInput.data));
  } catch (error) {
    if (error instanceof InvalidTranslationSettingsError || error instanceof MissingTranslationSecretKeyError) {
      response.status(400).json({error: error.message});
      return;
    }

    requestLogger.error({err: error}, 'Failed to update translation settings');
    response.status(500).json({error: 'Failed to update translation settings.'});
  }
});

app.post('/api/reader/translate', (request, response) => {
  const requestLogger = getRequestLogger(response);
  const parsedInput = parseReaderTranslationInput(request.body);

  if (parsedInput.success === false) {
    response.status(400).json({error: parsedInput.error});
    return;
  }

  streamReaderSelectionTranslation(parsedInput.data, response).catch((error) => {
    requestLogger.error({err: error}, 'Failed to stream reader translation');

    if (!response.headersSent) {
      response.status(500).json({error: 'Failed to stream translation.'});
      return;
    }

    response.end();
  });
});

app.get('/api/settings/plugins', (_request, response) => {
  const settings = getPluginSettings();

  response.json({
    enabledPluginIds: settings.enabledPluginIds,
    plugins: listPluginDescriptors(settings),
  });
});

app.get('/api/settings/plugins/:pluginId/config', (request, response) => {
  if (request.params.pluginId !== rakutenBooksPluginId) {
    response.status(404).json({error: 'Plugin config not found.'});
    return;
  }

  response.json(getRakutenBooksConfigStatus());
});

app.put('/api/settings/plugins/:pluginId/config', (request, response) => {
  const requestLogger = getRequestLogger(response).child({pluginId: request.params.pluginId});

  if (request.params.pluginId !== rakutenBooksPluginId) {
    response.status(404).json({error: 'Plugin config not found.'});
    return;
  }

  const parsedInput = parseRakutenBooksConfigInput(request.body);

  if (parsedInput.success === false) {
    response.status(400).json({error: parsedInput.error});
    return;
  }

  try {
    response.json(updateRakutenBooksConfig(parsedInput.data));
  } catch (error) {
    if (error instanceof InvalidPluginConfigError || error instanceof MissingSecretKeyError) {
      response.status(400).json({error: error.message});
      return;
    }

    requestLogger.error({err: error}, 'Failed to update plugin config');
    response.status(500).json({error: 'Failed to update plugin config.'});
  }
});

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
    response.json({
      results: await scrapeMetadata(parsedInput.data),
    });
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

app.put('/api/settings/plugins', (request, response) => {
  const parsedInput = parsePluginSettingsInput(request.body);

  if (parsedInput.success === false) {
    response.status(400).json({error: parsedInput.error});
    return;
  }

  const settings = updatePluginSettings(parsedInput.data);

  response.json({
    enabledPluginIds: settings.enabledPluginIds,
    plugins: listPluginDescriptors(settings),
  });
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
      requestLogger.info(
        {
          absolutePath: uploadedFile.absolutePath,
          fileName: uploadedFile.fileName,
          requestedRelativePath: uploadPath.relativePath,
          size: uploadedFile.size,
          storedPath: uploadedFile.storedPath,
          wasRenamed: uploadedFile.wasRenamed,
        },
        'Completed shelf upload',
      );
      response.status(201).json({
        fileName: uploadedFile.fileName,
        size: uploadedFile.size,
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
    response.json(await scanShelf(shelf));
  } catch (error) {
    if (error instanceof UnsupportedShelfScanError) {
      requestLogger.warn({bookType: shelf.bookType}, 'Rejected scan request for unsupported shelf type');
      response.status(409).json({error: error.message});
      return;
    }

    requestLogger.error({bookType: shelf.bookType, err: error}, 'Failed to scan shelf');
    response.status(500).json({error: 'Failed to scan shelf.'});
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

app.get('/api/books/search', (request, response) => {
  const query = typeof request.query.q === 'string' ? request.query.q : '';
  const requestedLimit = typeof request.query.limit === 'string' ? Number(request.query.limit) : 8;
  const limit = Number.isFinite(requestedLimit) ? requestedLimit : 8;

  response.json(searchCatalogBooks(query, limit));
});

app.put('/api/books/:bookId/favorite', (request, response) => {
  if (!getCatalogBookById(request.params.bookId)) {
    response.status(404).json({error: 'Book not found.'});
    return;
  }

  addFavoriteBook(request.params.bookId);
  response.status(204).end();
});

app.get('/api/books/:bookId/chapters', async (request, response) => {
  const requestLogger = getRequestLogger(response).child({bookId: request.params.bookId});

  try {
    const chapters = await getBookChapters(request.params.bookId);

    if (!chapters) {
      requestLogger.warn('Book chapters not found');
      response.status(404).json({error: 'Book not found.'});
      return;
    }

    response.json(chapters);
  } catch (error) {
    if (error instanceof ReaderBookUnavailableError) {
      requestLogger.warn({err: error}, 'Book chapters are unavailable');
      response.status(422).json({error: error.message});
      return;
    }

    requestLogger.error({err: error}, 'Failed to read book chapters');
    response.status(500).json({error: 'Failed to read book chapters.'});
  }
});

app.get('/api/books/:bookId/reader', async (request, response) => {
  const requestLogger = getRequestLogger(response).child({bookId: request.params.bookId});

  try {
    const chapterId = typeof request.query.chapter === 'string' ? request.query.chapter : undefined;
    const readerBook = await getReaderBook(request.params.bookId, chapterId);

    if (!readerBook) {
      requestLogger.warn({chapterId}, 'Reader book not found');
      response.status(404).json({error: 'Book not found.'});
      return;
    }

    response.json(readerBook);
  } catch (error) {
    if (error instanceof ReaderBookUnavailableError) {
      requestLogger.warn({chapterId: request.query.chapter, err: error}, 'Reader book is unavailable');
      response.status(422).json({error: error.message});
      return;
    }

    requestLogger.error({chapterId: request.query.chapter, err: error}, 'Failed to read book');
    response.status(500).json({error: 'Failed to read book.'});
  }
});

app.get('/api/books/:bookId/progress', (request, response) => {
  response.json(getReadingProgress(request.params.bookId));
});

app.put('/api/books/:bookId/progress', (request, response) => {
  if (!getCatalogBookById(request.params.bookId)) {
    response.status(404).json({error: 'Book not found.'});
    return;
  }

  const parsedInput = parseReadingProgressInput(request.params.bookId, request.body);

  if (parsedInput.success === false) {
    response.status(400).json({error: parsedInput.error});
    return;
  }

  response.json(upsertReadingProgress(parsedInput.data));
});

app.get('/api/books/:bookId/resource', async (request, response) => {
  const requestLogger = getRequestLogger(response).child({bookId: request.params.bookId});
  const resourcePath = typeof request.query.path === 'string' ? request.query.path : '';

  if (!resourcePath) {
    response.status(400).json({error: 'Book resource path is required.'});
    return;
  }

  try {
    const resource = await getReaderResource(request.params.bookId, resourcePath);
    response.setHeader('Cache-Control', 'public, max-age=3600');
    response.type(resource.contentType).send(resource.buffer);
  } catch (error) {
    if (error instanceof ReaderResourceUnavailableError) {
      requestLogger.warn({err: error, resourcePath}, 'Reader resource is unavailable');
      response.status(404).json({error: error.message});
      return;
    }

    requestLogger.error({err: error, resourcePath}, 'Failed to load reader resource');
    response.status(500).json({error: 'Failed to load reader resource.'});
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

if (fs.existsSync(clientIndexPath)) {
  app.use(express.static(clientDistPath, {index: false}));

  app.get(/^(?!\/api\/).*/, (_request, response) => {
    response.sendFile(clientIndexPath);
  });
}

app.listen(serverPort, serverHost, () => {
  logger.info(
    {
      serverHost,
      serverPort,
    },
    'Shelf API listening',
  );
});

function parseCreateShelfInput(body: unknown):
  | {success: true; data: CreateShelfInput | UpdateShelfInput}
  | {success: false; error: string} {
  if (!isRecord(body)) {
    return {success: false, error: 'Invalid request body.'};
  }

  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const bookType = body.bookType;
  const watchedPath = parseShelfPathInput(body.watchedPath, {allowEmpty: true});
  const uploadsPath = parseShelfPathInput(body.uploadsPath, {allowEmpty: false});

  if (!name) {
    return {success: false, error: 'Shelf name is required.'};
  }

  if (watchedPath.success === false) {
    return {success: false, error: watchedPath.error};
  }

  if (uploadsPath.success === false) {
    return {success: false, error: uploadsPath.error};
  }

  if (!isShelfBookType(bookType)) {
    return {success: false, error: 'Book type is invalid.'};
  }

  return {
    success: true,
    data: {
      name,
      bookType,
      watchedPath: watchedPath.storedPath,
      uploadsPath: uploadsPath.storedPath
    }
  };
}

function parseReaderCacheSettingsInput(body: unknown):
  | {success: true; data: ReaderCacheSettingsRecord}
  | {success: false; error: string} {
  if (!isRecord(body)) {
    return {success: false, error: 'Invalid request body.'};
  }

  const imageCacheLimitMb = parseReaderCacheSettingValue(body.imageCacheLimitMb);
  const textCacheLimitMb = parseReaderCacheSettingValue(body.textCacheLimitMb);
  const preloadAheadChapterCount = parseReaderCacheSettingValue(body.preloadAheadChapterCount);
  const preloadBehindChapterCount = parseReaderCacheSettingValue(body.preloadBehindChapterCount);
  const imageWarmAheadChapterCount = parseReaderCacheSettingValue(body.imageWarmAheadChapterCount);
  const imageKeepBehindChapterCount = parseReaderCacheSettingValue(body.imageKeepBehindChapterCount);

  if (
    imageCacheLimitMb === null ||
    textCacheLimitMb === null ||
    preloadAheadChapterCount === null ||
    preloadBehindChapterCount === null ||
    imageWarmAheadChapterCount === null ||
    imageKeepBehindChapterCount === null
  ) {
    return {success: false, error: 'Reader cache settings must be -1 or a non-negative integer.'};
  }

  return {
    success: true,
    data: {
      imageCacheLimitMb,
      textCacheLimitMb,
      preloadAheadChapterCount,
      preloadBehindChapterCount,
      imageWarmAheadChapterCount,
      imageKeepBehindChapterCount,
    },
  };
}

function parseReaderSelectionMenuSettingsInput(body: unknown):
  | {success: true; data: ReaderSelectionMenuSettingsRecord}
  | {success: false; error: string} {
  if (!isRecord(body)) {
    return {success: false, error: 'Invalid request body.'};
  }

  if (typeof body.chatGptPrompt !== 'string') {
    return {success: false, error: 'ChatGPT prompt must be a string.'};
  }

  if (!Array.isArray(body.actions)) {
    return {success: false, error: 'Menu actions must be an array.'};
  }

  const seenActionIds = new Set<ReaderSelectionMenuActionId>();
  const actions: ReaderSelectionMenuSettingsRecord['actions'] = [];

  for (const action of body.actions) {
    if (!isRecord(action)) {
      return {success: false, error: 'Menu actions must be objects.'};
    }

    if (!isReaderSelectionMenuActionId(action.id)) {
      return {success: false, error: 'Menu action id is invalid.'};
    }

    if (typeof action.enabled !== 'boolean') {
      return {success: false, error: 'Menu action enabled value must be a boolean.'};
    }

    if (seenActionIds.has(action.id)) {
      return {success: false, error: 'Menu action ids must be unique.'};
    }

    seenActionIds.add(action.id);
    actions.push({
      enabled: action.enabled,
      id: action.id,
    });
  }

  if (actions.length === 0 || actions.every((action) => !action.enabled)) {
    return {success: false, error: 'At least one menu action must be enabled.'};
  }

  return {
    success: true,
    data: {
      actions,
      chatGptPrompt: body.chatGptPrompt,
    },
  };
}

function isReaderSelectionMenuActionId(value: unknown): value is ReaderSelectionMenuActionId {
  return (
    value === 'copy' ||
    value === 'search' ||
    value === 'chatgpt' ||
    value === 'share' ||
    value === 'translate'
  );
}

function parseTranslationSettingsInput(body: unknown):
  | {success: true; data: TranslationSettingsInputRecord}
  | {success: false; error: string} {
  if (!isRecord(body)) {
    return {success: false, error: 'Invalid request body.'};
  }

  if (body.provider !== 'none' && body.provider !== 'openai' && body.provider !== 'deeplx') {
    return {success: false, error: 'Translation provider is invalid.'};
  }

  if (typeof body.baseUrl !== 'string') {
    return {success: false, error: 'Translation base URL must be a string.'};
  }

  if (typeof body.model !== 'string') {
    return {success: false, error: 'Translation model must be a string.'};
  }

  if (typeof body.targetLang !== 'string') {
    return {success: false, error: 'Translation target language must be a string.'};
  }

  if (typeof body.fullTextLoggingEnabled !== 'boolean') {
    return {success: false, error: 'Full text logging setting must be a boolean.'};
  }

  if ('apiKey' in body && body.apiKey !== undefined && typeof body.apiKey !== 'string') {
    return {success: false, error: 'Translation API key must be a string.'};
  }

  return {
    success: true,
    data: {
      apiKey: typeof body.apiKey === 'string' ? body.apiKey : undefined,
      baseUrl: body.baseUrl,
      fullTextLoggingEnabled: body.fullTextLoggingEnabled,
      model: body.model,
      provider: body.provider,
      targetLang: body.targetLang,
    },
  };
}

function parseReaderTranslationInput(body: unknown):
  | {success: true; data: {bookId?: string; selectedText: string}}
  | {success: false; error: string} {
  if (!isRecord(body)) {
    return {success: false, error: 'Invalid request body.'};
  }

  if (typeof body.selectedText !== 'string') {
    return {success: false, error: 'Selected text must be a string.'};
  }

  if ('bookId' in body && body.bookId !== undefined && typeof body.bookId !== 'string') {
    return {success: false, error: 'Book id must be a string.'};
  }

  return {
    success: true,
    data: {
      bookId: typeof body.bookId === 'string' ? body.bookId : undefined,
      selectedText: body.selectedText,
    },
  };
}

function parsePluginSettingsInput(body: unknown):
  | {success: true; data: PluginSettingsRecord}
  | {success: false; error: string} {
  if (!isRecord(body)) {
    return {success: false, error: 'Invalid request body.'};
  }

  if (!Array.isArray(body.enabledPluginIds)) {
    return {success: false, error: 'Enabled plugin IDs must be an array.'};
  }

  if (body.enabledPluginIds.some((pluginId) => typeof pluginId !== 'string')) {
    return {success: false, error: 'Enabled plugin IDs must be strings.'};
  }

  return {
    success: true,
    data: {
      enabledPluginIds: body.enabledPluginIds,
    },
  };
}

function parseMetadataScrapeInput(body: unknown):
  | {success: true; data: {sourceId: MetadataScrapeSourceId; bookFileIds: string[]}}
  | {success: false; error: string} {
  if (!isRecord(body)) {
    return {success: false, error: 'Invalid request body.'};
  }

  if (body.sourceId !== 'file-metadata' && body.sourceId !== rakutenBooksPluginId) {
    return {success: false, error: 'Metadata source is invalid.'};
  }

  if (!Array.isArray(body.bookFileIds) || body.bookFileIds.length === 0) {
    return {success: false, error: 'At least one book file is required.'};
  }

  if (body.bookFileIds.some((bookFileId) => typeof bookFileId !== 'string' || bookFileId.trim().length === 0)) {
    return {success: false, error: 'Book file IDs must be non-empty strings.'};
  }

  return {
    success: true,
    data: {
      bookFileIds: [...new Set(body.bookFileIds.map((bookFileId) => bookFileId.trim()))],
      sourceId: body.sourceId,
    },
  };
}

function parseMetadataCandidateSearchInput(body: unknown):
  | {success: true; data: {author: string; bookFileId: string; isbn: string; sourceId: MetadataScrapeSourceId; title: string}}
  | {success: false; error: string} {
  if (!isRecord(body)) {
    return {success: false, error: 'Invalid request body.'};
  }

  if (body.sourceId !== rakutenBooksPluginId) {
    return {success: false, error: 'Metadata candidate source is invalid.'};
  }

  const bookFileId = typeof body.bookFileId === 'string' ? body.bookFileId.trim() : '';

  if (!bookFileId) {
    return {success: false, error: 'Book file ID is required.'};
  }

  return {
    success: true,
    data: {
      author: parseMetadataTextInput(body.author),
      bookFileId,
      isbn: parseMetadataTextInput(body.isbn),
      sourceId: body.sourceId,
      title: parseMetadataTextInput(body.title),
    },
  };
}

function parseMetadataCandidateApplyInput(body: unknown):
  | {success: true; data: {candidate: MetadataScrapeCandidateRecord; sourceId: MetadataScrapeSourceId}}
  | {success: false; error: string} {
  if (!isRecord(body)) {
    return {success: false, error: 'Invalid request body.'};
  }

  if (body.sourceId !== rakutenBooksPluginId || !isRecord(body.candidate)) {
    return {success: false, error: 'Metadata candidate is invalid.'};
  }

  const candidate = body.candidate;

  if (candidate.sourceId !== rakutenBooksPluginId || !isRecord(candidate.metadata)) {
    return {success: false, error: 'Metadata candidate is invalid.'};
  }

  return {
    success: true,
    data: {
      candidate: {
        confidence: typeof candidate.confidence === 'number' ? candidate.confidence : 0,
        externalId: parseMetadataTextInput(candidate.externalId),
        externalUrl: parseMetadataTextInput(candidate.externalUrl),
        metadata: {
          author: parseMetadataTextInput(candidate.metadata.author),
          cover: parseMetadataTextInput(candidate.metadata.cover),
          coverThumbnail: parseMetadataTextInput(candidate.metadata.coverThumbnail),
          description: parseMetadataTextInput(candidate.metadata.description),
          isbn: parseMetadataTextInput(candidate.metadata.isbn),
          language: parseMetadataTextInput(candidate.metadata.language),
          publishedAt: parseMetadataTextInput(candidate.metadata.publishedAt),
          publisher: parseMetadataTextInput(candidate.metadata.publisher),
          subjects: Array.isArray(candidate.metadata.subjects)
            ? candidate.metadata.subjects.filter((subject): subject is string => typeof subject === 'string')
            : [],
          title: parseMetadataTextInput(candidate.metadata.title),
        },
        sourceId: candidate.sourceId,
      },
      sourceId: body.sourceId,
    },
  };
}

function parseRakutenBooksConfigInput(body: unknown):
  | {success: true; data: {accessKey: string; applicationId: string}}
  | {success: false; error: string} {
  if (!isRecord(body)) {
    return {success: false, error: 'Invalid request body.'};
  }

  const applicationId = typeof body.applicationId === 'string' ? body.applicationId.trim() : '';
  const accessKey = typeof body.accessKey === 'string' ? body.accessKey.trim() : '';

  if (!applicationId || !accessKey) {
    return {success: false, error: 'Application ID and access key are required.'};
  }

  return {
    success: true,
    data: {
      accessKey,
      applicationId,
    },
  };
}

function parseEditableBookMetadataInput(body: unknown):
  | {success: true; data: EditableBookMetadata}
  | {success: false; error: string} {
  if (!isRecord(body)) {
    return {success: false, error: 'Invalid request body.'};
  }

  const subjectsValue = body.subjects;

  if (subjectsValue !== undefined && (!Array.isArray(subjectsValue) || subjectsValue.some((subject) => typeof subject !== 'string'))) {
    return {success: false, error: 'Subjects must be an array of strings.'};
  }

  return {
    success: true,
    data: {
      author: parseMetadataTextInput(body.author),
      cover: parseMetadataTextInput(body.cover),
      coverThumbnail: parseMetadataTextInput(body.coverThumbnail),
      description: parseMetadataTextInput(body.description),
      isbn: parseMetadataTextInput(body.isbn),
      language: parseMetadataTextInput(body.language),
      publishedAt: parseMetadataTextInput(body.publishedAt),
      publisher: parseMetadataTextInput(body.publisher),
      subjects: Array.isArray(subjectsValue) ? subjectsValue : [],
      title: parseMetadataTextInput(body.title),
    },
  };
}

function parseMetadataTextInput(value: unknown) {
  return typeof value === 'string' ? value : '';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function parseReaderCacheSettingValue(value: unknown) {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -1) {
    return null;
  }

  return value;
}

function isShelfBookType(value: unknown): value is ShelfBookType {
  return typeof value === 'string' && shelfBookTypes.includes(value as ShelfBookType);
}

function parseShelfPathInput(
  value: unknown,
  options: {allowEmpty: boolean},
):
  | {success: true; absolutePath: string; storedPath: string}
  | {success: false; error: string} {
  const rawValue = typeof value === 'string' ? value.trim() : '';

  if (!rawValue) {
    if (options.allowEmpty) {
      return {success: true, absolutePath: appRootPath, storedPath: ''};
    }

    return {success: false, error: 'Uploads path is required.'};
  }

  const isAbsolutePath = path.isAbsolute(rawValue);
  const resolvedPath = isAbsolutePath ? path.resolve(rawValue) : path.resolve(appRootPath, rawValue);

  return {
    success: true,
    absolutePath: resolvedPath,
    storedPath: isAbsolutePath ? toAbsoluteClientPath(resolvedPath) : toStoredRelativePath(rawValue),
  };
}

function browseDirectories(requestedAbsolutePath: string): DirectoryBrowseResult {
  const currentAbsolutePath = findNearestExistingDirectory(requestedAbsolutePath);
  const currentPath = toClientPath(currentAbsolutePath);
  const directories = fs
    .readdirSync(currentAbsolutePath, {withFileTypes: true})
    .filter((entry) => entry.isDirectory())
    .sort((left, right) => left.name.localeCompare(right.name))
    .map((entry) => {
      const entryAbsolutePath = path.join(currentAbsolutePath, entry.name);

      return {
        name: entry.name,
        relativePath: toClientPath(entryAbsolutePath),
      };
    });

  const filesystemRoot = path.parse(currentAbsolutePath).root;

  return {
    currentPath,
    directories,
    parentPath: currentAbsolutePath === filesystemRoot ? null : toClientPath(path.dirname(currentAbsolutePath)),
  };
}

function getPathQueryValue(value: unknown) {
  return typeof value === 'string' ? value : '';
}

function findNearestExistingDirectory(startAbsolutePath: string) {
  let currentAbsolutePath = startAbsolutePath;

  while (true) {
    if (fs.existsSync(currentAbsolutePath) && fs.statSync(currentAbsolutePath).isDirectory()) {
      return currentAbsolutePath;
    }

    const parentAbsolutePath = path.dirname(currentAbsolutePath);

    if (parentAbsolutePath === currentAbsolutePath) {
      return currentAbsolutePath;
    }

    currentAbsolutePath = parentAbsolutePath;
  }
}
