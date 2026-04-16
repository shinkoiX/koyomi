import express from 'express';
import fs from 'node:fs';
import path from 'node:path';

import {createShelf, DuplicateShelfNameError, listShelves} from './shelfRepository.js';
import {shelfBookTypes, type CreateShelfInput, type ShelfBookType} from './types.js';

const serverPort = Number(process.env.PORT ?? process.env.SERVER_PORT ?? 4000);
const serverHost = process.env.HOST ?? process.env.SERVER_HOST ?? '127.0.0.1';
const app = express();
const clientDistPath = path.resolve(process.cwd(), 'dist');
const clientIndexPath = path.join(clientDistPath, 'index.html');

app.use(express.json());

app.get('/api/health', (_request, response) => {
  response.json({status: 'ok'});
});

app.get('/api/shelves', (_request, response) => {
  response.json(listShelves());
});

app.post('/api/shelves', (request, response) => {
  const parsedInput = parseCreateShelfInput(request.body);

  if (parsedInput.success === false) {
    const {error} = parsedInput;
    response.status(400).json({error});
    return;
  }

  try {
    const shelf = createShelf(parsedInput.data);
    response.status(201).json(shelf);
  } catch (error) {
    if (error instanceof DuplicateShelfNameError) {
      response.status(409).json({error: error.message});
      return;
    }

    console.error('Failed to create shelf', error);
    response.status(500).json({error: 'Failed to create shelf.'});
  }
});

if (fs.existsSync(clientIndexPath)) {
  app.use(express.static(clientDistPath, {index: false}));

  app.get(/^(?!\/api\/).*/, (_request, response) => {
    response.sendFile(clientIndexPath);
  });
}

app.listen(serverPort, serverHost, () => {
  console.log(`Shelf API listening on http://${serverHost}:${serverPort}`);
});

function parseCreateShelfInput(body: unknown):
  | {success: true; data: CreateShelfInput}
  | {success: false; error: string} {
  if (!isRecord(body)) {
    return {success: false, error: 'Invalid request body.'};
  }

  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const storagePath = typeof body.storagePath === 'string' ? body.storagePath.trim() : '';
  const bookType = body.bookType;

  if (!name) {
    return {success: false, error: 'Shelf name is required.'};
  }

  if (!storagePath) {
    return {success: false, error: 'Storage path is required.'};
  }

  if (!isShelfBookType(bookType)) {
    return {success: false, error: 'Book type is invalid.'};
  }

  return {
    success: true,
    data: {
      name,
      bookType,
      storagePath
    }
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isShelfBookType(value: unknown): value is ShelfBookType {
  return typeof value === 'string' && shelfBookTypes.includes(value as ShelfBookType);
}
