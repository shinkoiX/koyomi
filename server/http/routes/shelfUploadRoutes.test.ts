import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import {withHttpTestServer} from '../../testing/httpTestServer.js';

test('preserves direct and chunked shelf upload status and error contracts', async () => {
  await withTempDirectory(async (tempDirectoryPath) => {
    const originalCwd = process.cwd();
    const originalMaxUploadBytes = process.env.KOYOMI_MAX_UPLOAD_BYTES;
    const originalStorageReserveBytes = process.env.KOYOMI_UPLOAD_STORAGE_RESERVE_BYTES;

    try {
      process.chdir(tempDirectoryPath);
      process.env.KOYOMI_MAX_UPLOAD_BYTES = '4';
      process.env.KOYOMI_UPLOAD_STORAGE_RESERVE_BYTES = '1';

      const {default: express} = await import('express');
      const {database} = await import('../../database.js');
      const {createShelf} = await import('../../library/shelfRepository.js');
      const {requestLoggingMiddleware} = await import('../../logger.js');
      const {registerShelfUploadRoutes} = await import('./shelfUploadRoutes.js');
      const app = express();
      const shelf = createShelf({
        bookType: 'NovelPublished',
        name: 'Upload Route Contract Shelf',
        uploadsPath: './library/uploads',
        watchedPath: '',
      });

      app.use('/api', requestLoggingMiddleware);
      app.use(express.json());
      registerShelfUploadRoutes(app);

      await withHttpTestServer(app, async (baseUrl) => {
        const missingShelfResponse = await fetch(`${baseUrl}/api/shelves/missing/upload`, {
          headers: {'x-upload-filename': 'missing.epub'},
          method: 'POST',
        });
        assert.equal(missingShelfResponse.status, 404);

        const incompatibleResponse = await fetch(`${baseUrl}/api/shelves/${shelf.id}/upload`, {
          body: 'cbz',
          headers: {'x-upload-filename': 'book.cbz'},
          method: 'POST',
        });
        assert.equal(incompatibleResponse.status, 400);

        const uploadedResponse = await fetch(`${baseUrl}/api/shelves/${shelf.id}/upload`, {
          body: 'epub',
          headers: {
            'x-defer-scan': 'true',
            'x-upload-filename': 'book.epub',
          },
          method: 'POST',
        });
        const uploadedPayload = await uploadedResponse.json() as {
          fileName: string;
          size: number;
          status: string;
          storedPath: string;
        };

        assert.equal(uploadedResponse.status, 201);
        assert.deepEqual(
          {
            fileName: uploadedPayload.fileName,
            size: uploadedPayload.size,
            status: uploadedPayload.status,
          },
          {fileName: 'book.epub', size: 4, status: 'uploaded'},
        );
        assert.ok(uploadedPayload.storedPath.endsWith('/library/uploads/book.epub'));

        for (const [file, status] of [
          ['unmatched.epub.koyomi.json', 400], ['other.json', 400], ['book.epub.koyomi.json', 201],
        ] as const) {
          const response = await fetch(`${baseUrl}/api/shelves/${shelf.id}/upload`, {
            body: '{}',
            headers: {'x-defer-scan': 'true', 'x-upload-filename': file},
            method: 'POST',
          });
          assert.equal(response.status, status);
        }

        const oversizedResponse = await fetch(`${baseUrl}/api/shelves/${shelf.id}/upload`, {
          body: 'large',
          headers: {
            'x-defer-scan': 'true',
            'x-upload-filename': 'large.epub',
          },
          method: 'POST',
        });
        assert.equal(oversizedResponse.status, 413);
        assert.deepEqual(await oversizedResponse.json(), {
          error: 'Upload exceeds the maximum size of 4 bytes.',
        });

        const oversizedChunkedResponse = await fetch(
          `${baseUrl}/api/shelves/${shelf.id}/upload/chunked`,
          {
            body: JSON.stringify({relativePath: 'chunked.epub', size: 5}),
            headers: {'content-type': 'application/json'},
            method: 'POST',
          },
        );
        assert.equal(oversizedChunkedResponse.status, 413);

        const invalidChunkIndexResponse = await fetch(
          `${baseUrl}/api/shelves/${shelf.id}/upload/chunked/unknown/chunks/not-a-number`,
          {body: 'x', method: 'PUT'},
        );
        assert.equal(invalidChunkIndexResponse.status, 400);
        assert.deepEqual(await invalidChunkIndexResponse.json(), {
          error: 'Upload chunk index is invalid.',
        });
      });

      database.close();
    } finally {
      process.chdir(originalCwd);
      restoreEnvironmentVariable('KOYOMI_MAX_UPLOAD_BYTES', originalMaxUploadBytes);
      restoreEnvironmentVariable('KOYOMI_UPLOAD_STORAGE_RESERVE_BYTES', originalStorageReserveBytes);
    }
  });
});

function restoreEnvironmentVariable(name: string, value: string | undefined) {
  if (value === undefined) {
    delete process.env[name];
    return;
  }

  process.env[name] = value;
}

async function withTempDirectory(run: (tempDirectoryPath: string) => Promise<void>) {
  const tempDirectoryPath = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'koyomi-upload-routes-test-'));

  try {
    await run(tempDirectoryPath);
  } finally {
    await fs.promises.rm(tempDirectoryPath, {force: true, recursive: true});
  }
}
