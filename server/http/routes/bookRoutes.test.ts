import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import {withHttpTestServer} from '../../testing/httpTestServer.js';

test('preserves book catalog, state, progress, and reader route contracts', async () => {
  await withTempDirectory(async (tempDirectoryPath) => {
    const originalCwd = process.cwd();

    try {
      process.chdir(tempDirectoryPath);

      const {default: express} = await import('express');
      const {database} = await import('../../database.js');
      const {createBookFile} = await import('../../books/bookFileRepository.js');
      const {createBook} = await import('../../books/bookRepository.js');
      const {createShelf} = await import('../../library/shelfRepository.js');
      const {requestLoggingMiddleware} = await import('../../logger.js');
      const {registerBookRoutes} = await import('./bookRoutes.js');
      const app = express();
      const epubPath = path.join(tempDirectoryPath, 'library/uploads/route-contract.epub');

      await fs.promises.mkdir(path.dirname(epubPath), {recursive: true});
      await fs.promises.writeFile(epubPath, 'EPUB');

      const shelf = createShelf({
        bookType: 'NovelPublished',
        name: 'Route Contract Shelf',
        uploadsPath: './library/uploads',
        watchedPath: '',
      });
      const book = createBook({
        author: 'Contract Author',
        contentFingerprint: 'route-contract-fingerprint',
        cover: '',
        coverThumbnail: '',
        description: 'Route contract description.',
        isbn: '',
        language: 'en',
        publishedAt: '',
        publisher: '',
        serialStartedAt: '',
        serialUpdatedAt: '',
        serialUrl: '',
        shelfId: shelf.id,
        subjects: ['contract'],
        title: 'Route Contract Book',
      });

      const bookFile = createBookFile({
        bookId: book.id,
        contentFingerprint: 'route-contract-fingerprint',
        fileMtime: 1,
        fileName: 'route-contract.epub',
        fileSize: 4,
        lastScannedAt: new Date().toISOString(),
        shelfId: shelf.id,
        sourceType: 'upload',
        storedPath: './library/uploads/route-contract.epub',
      });

      app.use('/api', requestLoggingMiddleware);
      app.use(express.json());
      registerBookRoutes(app);

      await withHttpTestServer(app, async (baseUrl) => {
        const searchResponse = await fetch(`${baseUrl}/api/books/search?q=Route%20Contract&limit=4`);

        assert.equal(searchResponse.status, 200);
        const searchPayload = await searchResponse.json() as Array<{id: string; title: string}>;
        assert.deepEqual(searchPayload.map(({id, title}) => ({id, title})), [
          {id: book.id, title: 'Route Contract Book'},
        ]);

        const detailResponse = await fetch(`${baseUrl}/api/books/${book.id}`);
        const detailPayload = await detailResponse.json() as {book: {id: string; title: string}};

        assert.equal(detailResponse.status, 200);
        assert.deepEqual(
          {id: detailPayload.book.id, title: detailPayload.book.title},
          {id: book.id, title: 'Route Contract Book'},
        );

        const downloadResponse = await fetch(`${baseUrl}/api/books/${book.id}/download`);
        assert.equal(downloadResponse.status, 200);
        assert.match(downloadResponse.headers.get('content-disposition') ?? '', /route-contract\.epub/);
        assert.deepEqual(
          Buffer.from(await downloadResponse.arrayBuffer()),
          await fs.promises.readFile(epubPath),
        );

        const missingDownloadResponse = await fetch(`${baseUrl}/api/books/missing-book/download`);
        assert.equal(missingDownloadResponse.status, 404);
        assert.deepEqual(await missingDownloadResponse.json(), {error: 'Book download is unavailable.'});

        const volumeDownloadResponse = await fetch(
          `${baseUrl}/api/books/${book.id}/manga/volumes/${bookFile.id}/download`,
        );
        assert.equal(volumeDownloadResponse.status, 200);
        assert.match(volumeDownloadResponse.headers.get('content-disposition') ?? '', /route-contract\.epub/);
        assert.deepEqual(
          Buffer.from(await volumeDownloadResponse.arrayBuffer()),
          await fs.promises.readFile(epubPath),
        );

        const missingVolumeDownloadResponse = await fetch(
          `${baseUrl}/api/books/${book.id}/manga/volumes/missing-volume/download`,
        );
        assert.equal(missingVolumeDownloadResponse.status, 404);

        const favoriteResponse = await fetch(`${baseUrl}/api/books/${book.id}/favorite`, {method: 'PUT'});
        assert.equal(favoriteResponse.status, 204);

        const invalidProgressResponse = await fetch(`${baseUrl}/api/books/${book.id}/progress`, {
          body: JSON.stringify({}),
          headers: {'content-type': 'application/json'},
          method: 'PUT',
        });
        assert.equal(invalidProgressResponse.status, 400);

        const missingResourcePathResponse = await fetch(`${baseUrl}/api/books/${book.id}/resource`);
        assert.equal(missingResourcePathResponse.status, 400);
        assert.deepEqual(await missingResourcePathResponse.json(), {
          error: 'Book resource path is required.',
        });

        const invalidMangaOptionsResponse = await fetch(
          `${baseUrl}/api/books/${book.id}/manga/reader?pageLayout=adaptive`,
        );
        assert.equal(invalidMangaOptionsResponse.status, 400);

        const deleteMissingResponse = await fetch(`${baseUrl}/api/books/missing-book`, {
          body: JSON.stringify({deleteSourceFiles: false}),
          headers: {'content-type': 'application/json'},
          method: 'DELETE',
        });
        assert.equal(deleteMissingResponse.status, 404);
        assert.deepEqual(await deleteMissingResponse.json(), {error: 'Book not found.'});
      });

      database.close();
    } finally {
      process.chdir(originalCwd);
    }
  });
});

async function withTempDirectory(run: (tempDirectoryPath: string) => Promise<void>) {
  const tempDirectoryPath = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'koyomi-book-routes-test-'));

  try {
    await run(tempDirectoryPath);
  } finally {
    await fs.promises.rm(tempDirectoryPath, {force: true, recursive: true});
  }
}
