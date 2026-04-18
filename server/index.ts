import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import {pipeline} from 'node:stream/promises';

import {getLibraryCatalog, getShelfCollectionDetail} from './catalogService.js';
import {coverAssetsDirectoryPath, coverAssetsPublicPath} from './dataPaths.js';
import {getRequestLogger, logger, requestLoggingMiddleware} from './logger.js';
import {
  appRootPath,
  isPathWithinDirectory,
  resolveStoredShelfPath,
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
  shelfBookTypes,
  type CreateShelfInput,
  type DirectoryBrowseResult,
  type ShelfBookType,
  type UpdateShelfInput,
  type UploadedShelfFile,
} from './types.js';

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
      const uploadedFile = await saveUploadedShelfFile(
        shelf.uploadsPath,
        uploadPath.relativePath,
        request,
        requestLogger,
      );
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

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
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

function parseUploadRelativePath(
  uploadPathValue: string | undefined,
  uploadFileNameValue: string | undefined,
): {success: true; relativePath: string} | {success: false; error: string} {
  const rawValue = uploadPathValue ?? uploadFileNameValue;

  if (!rawValue) {
    return {success: false, error: 'Upload filename is required.'};
  }

  let decodedValue = '';

  try {
    decodedValue = decodeURIComponent(rawValue).trim();
  } catch {
    return {success: false, error: 'Upload path is invalid.'};
  }

  if (!decodedValue || decodedValue.includes('\0')) {
    return {success: false, error: 'Upload path is invalid.'};
  }

  const normalizedPath = decodedValue.replace(/\\/g, '/').replace(/\/+/g, '/');

  if (
    normalizedPath.startsWith('/') ||
    normalizedPath.startsWith('./') ||
    normalizedPath.startsWith('../') ||
    /^[A-Za-z]:\//.test(normalizedPath)
  ) {
    return {success: false, error: 'Upload path is invalid.'};
  }

  const segments = normalizedPath.split('/');

  if (segments.some((segment) => !segment || segment === '.' || segment === '..')) {
    return {success: false, error: 'Upload path is invalid.'};
  }

  return {success: true, relativePath: segments.join('/')};
}

async function saveUploadedShelfFile(
  uploadsPath: string,
  requestedRelativePath: string,
  inputStream: NodeJS.ReadableStream,
  requestLogger: ReturnType<typeof getRequestLogger>,
): Promise<SavedUploadedShelfFile> {
  const targetDirectoryPath = resolveStoredShelfPath(uploadsPath);
  const uploadTarget = getAvailableUploadPath(targetDirectoryPath, requestedRelativePath);
  const targetFilePath = uploadTarget.absolutePath;

  fs.mkdirSync(path.dirname(targetFilePath), {recursive: true});

  try {
    await pipeline(inputStream, fs.createWriteStream(targetFilePath));
    const fileStat = await fs.promises.stat(targetFilePath);

    if (fileStat.size === 0) {
      await fs.promises.rm(targetFilePath, {force: true});
      requestLogger.warn({absolutePath: targetFilePath}, 'Removed empty uploaded file');
      throw new EmptyUploadBodyError();
    }

    return {
      absolutePath: targetFilePath,
      fileName: path.basename(targetFilePath),
      size: fileStat.size,
      storedPath: toClientPath(targetFilePath),
      wasRenamed: uploadTarget.candidateIndex > 0,
    };
  } catch (error) {
    await fs.promises.rm(targetFilePath, {force: true});
    throw error;
  }
}

function getAvailableUploadPath(directoryPath: string, relativePath: string) {
  const parsedRelativePath = path.posix.parse(relativePath);
  const targetSubdirectoryPath = path.resolve(directoryPath, parsedRelativePath.dir || '.');

  if (!isPathWithinDirectory(directoryPath, targetSubdirectoryPath)) {
    throw new UploadPathError();
  }

  const parsedFile = path.parse(parsedRelativePath.base);
  const normalizedBaseName = parsedFile.name || 'upload';
  const normalizedExtension = parsedFile.ext;
  let candidateIndex = 0;

  while (true) {
    const candidateFileName =
      candidateIndex === 0
        ? `${normalizedBaseName}${normalizedExtension}`
        : `${normalizedBaseName} (${candidateIndex})${normalizedExtension}`;
    const candidatePath = path.join(targetSubdirectoryPath, candidateFileName);

    if (!fs.existsSync(candidatePath)) {
      return {absolutePath: candidatePath, candidateIndex};
    }

    candidateIndex += 1;
  }
}

class UploadPathError extends Error {
  constructor() {
    super('Upload path is invalid.');
    this.name = 'UploadPathError';
  }
}

class EmptyUploadBodyError extends Error {
  constructor() {
    super('Upload body is empty.');
    this.name = 'EmptyUploadBodyError';
  }
}

interface SavedUploadedShelfFile extends UploadedShelfFile {
  absolutePath: string;
  wasRenamed: boolean;
}
