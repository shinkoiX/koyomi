import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {Readable} from 'node:stream';
import test from 'node:test';

import type {Logger} from 'pino';

import {
  EmptyUploadBodyError,
  hashFile,
  previewShelfUploads,
  saveUploadedShelfFile,
} from './uploadService.js';
import {UploadTooLargeError} from './uploadLimits.js';

const testLogger = {
  warn() {},
} as unknown as Logger;

test('saves new uploads at the requested path', async () => {
  await withTempDirectory(async (tempDirectoryPath) => {
    const uploadsPath = path.join(tempDirectoryPath, 'uploads');

    const result = await saveUploadedShelfFile({
      inputStream: toStream('first'),
      logger: testLogger,
      requestedRelativePath: 'book.epub',
      uploadsPath,
    });

    assert.equal(result.fileName, 'book.epub');
    assert.equal(result.status, 'uploaded');
    assert.equal(result.wasRenamed, false);
    assert.equal(await fs.promises.readFile(path.join(uploadsPath, 'book.epub'), 'utf8'), 'first');
  });
});

test('saves long filenames without overflowing the temporary file name', async () => {
  await withTempDirectory(async (tempDirectoryPath) => {
    const uploadsPath = path.join(tempDirectoryPath, 'uploads');
    const longFileName = `${'long-book-title-'.repeat(12)}01.epub`;
    const requestedRelativePath = `Series/${longFileName}`;

    const result = await saveUploadedShelfFile({
      inputStream: toStream('long title content'),
      logger: testLogger,
      requestedRelativePath,
      uploadsPath,
    });

    assert.equal(result.fileName, longFileName);
    assert.equal(result.status, 'uploaded');
    assert.equal(await fs.promises.readFile(path.join(uploadsPath, requestedRelativePath), 'utf8'), 'long title content');
  });
});

test('skips same-path uploads with identical content', async () => {
  await withTempDirectory(async (tempDirectoryPath) => {
    const uploadsPath = path.join(tempDirectoryPath, 'uploads');
    const originalPath = path.join(uploadsPath, 'Series', 'book.epub');

    await fs.promises.mkdir(path.dirname(originalPath), {recursive: true});
    await fs.promises.writeFile(originalPath, 'same content');

    const result = await saveUploadedShelfFile({
      inputStream: toStream('same content'),
      logger: testLogger,
      requestedRelativePath: 'Series/book.epub',
      uploadsPath,
    });

    assert.equal(result.fileName, 'book.epub');
    assert.equal(result.status, 'skipped');
    assert.equal(result.wasRenamed, false);
    assert.equal(await fs.promises.readFile(originalPath, 'utf8'), 'same content');
    assert.equal(fs.existsSync(path.join(uploadsPath, 'Series', 'book (1).epub')), false);
  });
});

test('renames same-path uploads with different content', async () => {
  await withTempDirectory(async (tempDirectoryPath) => {
    const uploadsPath = path.join(tempDirectoryPath, 'uploads');
    const originalPath = path.join(uploadsPath, 'Series', 'book.epub');
    const renamedPath = path.join(uploadsPath, 'Series', 'book (1).epub');

    await fs.promises.mkdir(path.dirname(originalPath), {recursive: true});
    await fs.promises.writeFile(originalPath, 'original');

    const result = await saveUploadedShelfFile({
      inputStream: toStream('revised'),
      logger: testLogger,
      requestedRelativePath: 'Series/book.epub',
      uploadsPath,
    });

    assert.equal(result.fileName, 'book (1).epub');
    assert.equal(result.status, 'uploaded');
    assert.equal(result.wasRenamed, true);
    assert.equal(await fs.promises.readFile(originalPath, 'utf8'), 'original');
    assert.equal(await fs.promises.readFile(renamedPath, 'utf8'), 'revised');
  });
});

test('removes empty uploaded files', async () => {
  await withTempDirectory(async (tempDirectoryPath) => {
    const uploadsPath = path.join(tempDirectoryPath, 'uploads');

    await assert.rejects(
      () => saveUploadedShelfFile({
        inputStream: toStream(''),
        logger: testLogger,
        requestedRelativePath: 'empty.epub',
        uploadsPath,
      }),
      EmptyUploadBodyError,
    );

    assert.equal(fs.existsSync(path.join(uploadsPath, 'empty.epub')), false);
  });
});

test('stops oversized uploads and removes their temporary files', async () => {
  await withTempDirectory(async (tempDirectoryPath) => {
    const uploadsPath = path.join(tempDirectoryPath, 'uploads');

    await assert.rejects(
      () => saveUploadedShelfFile({
        inputStream: toStream('too large'),
        logger: testLogger,
        maxSizeBytes: 4,
        requestedRelativePath: 'large.epub',
        uploadsPath,
      }),
      UploadTooLargeError,
    );

    assert.deepEqual(await fs.promises.readdir(uploadsPath), []);
  });
});

test('previews same-path uploads with identical content as skips', async () => {
  await withTempDirectory(async (tempDirectoryPath) => {
    const uploadsPath = path.join(tempDirectoryPath, 'uploads');
    const originalPath = path.join(uploadsPath, 'Series', 'book.epub');

    await fs.promises.mkdir(path.dirname(originalPath), {recursive: true});
    await fs.promises.writeFile(originalPath, 'same content');
    const canonicalOriginalPath = await fs.promises.realpath(originalPath);

    const preview = await previewShelfUploads({
      candidates: [{
        contentHash: await hashFile(originalPath),
        relativePath: 'Series/book.epub',
        size: Buffer.byteLength('same content'),
      }],
      uploadsPath,
    });

    assert.deepEqual(preview.items, [{
      relativePath: 'Series/book.epub',
      size: Buffer.byteLength('same content'),
      status: 'skip',
      storedPath: canonicalOriginalPath,
    }]);
  });
});

test('previews missing and changed same-path uploads as uploads', async () => {
  await withTempDirectory(async (tempDirectoryPath) => {
    const uploadsPath = path.join(tempDirectoryPath, 'uploads');
    const originalPath = path.join(uploadsPath, 'Series', 'book.epub');

    await fs.promises.mkdir(path.dirname(originalPath), {recursive: true});
    await fs.promises.writeFile(originalPath, 'original');
    const canonicalUploadsPath = await fs.promises.realpath(uploadsPath);

    const preview = await previewShelfUploads({
      candidates: [
        {
          contentHash: await hashText('changed'),
          relativePath: 'Series/book.epub',
          size: Buffer.byteLength('changed'),
        },
        {
          contentHash: await hashText('new'),
          relativePath: 'Series/new.epub',
          size: Buffer.byteLength('new'),
        },
      ],
      uploadsPath,
    });

    assert.deepEqual(preview.items, [
      {
        relativePath: 'Series/book.epub',
        size: Buffer.byteLength('changed'),
        status: 'upload',
        storedPath: path.join(canonicalUploadsPath, 'Series', 'book.epub'),
      },
      {
        relativePath: 'Series/new.epub',
        size: Buffer.byteLength('new'),
        status: 'upload',
        storedPath: path.join(canonicalUploadsPath, 'Series', 'new.epub'),
      },
    ]);
  });
});

function toStream(content: string) {
  return Readable.from([Buffer.from(content)]);
}

async function hashText(content: string) {
  const tempDirectoryPath = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'koyomi-upload-hash-test-'));
  const filePath = path.join(tempDirectoryPath, 'content');

  try {
    await fs.promises.writeFile(filePath, content);
    return await hashFile(filePath);
  } finally {
    await fs.promises.rm(tempDirectoryPath, {force: true, recursive: true});
  }
}

async function withTempDirectory(callback: (tempDirectoryPath: string) => Promise<void>) {
  const previousLibraryRoots = process.env.KOYOMI_LIBRARY_ROOTS;
  const tempDirectoryPath = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'koyomi-upload-test-'));
  process.env.KOYOMI_LIBRARY_ROOTS = tempDirectoryPath;

  try {
    await callback(tempDirectoryPath);
  } finally {
    if (previousLibraryRoots === undefined) {
      delete process.env.KOYOMI_LIBRARY_ROOTS;
    } else {
      process.env.KOYOMI_LIBRARY_ROOTS = previousLibraryRoots;
    }

    await fs.promises.rm(tempDirectoryPath, {force: true, recursive: true});
  }
}
