import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {Readable} from 'node:stream';
import test from 'node:test';

import type {Logger} from 'pino';

import {
  ChunkedUploadNotFoundError,
  UploadChunkError,
  abortChunkedShelfUpload,
  cleanupExpiredChunkedShelfUploads,
  completeChunkedShelfUpload,
  createChunkedShelfUpload,
  saveChunkedShelfUploadChunk,
  shelfUploadChunkSizeBytes,
} from './uploadChunkService.js';
import {UploadTooLargeError} from './uploadLimits.js';

const testLogger = {
  warn() {},
} as unknown as Logger;

test('completes chunked uploads after receiving chunks out of order', async () => {
  await withTempDirectory(async (tempDirectoryPath) => {
    const uploadsPath = path.join(tempDirectoryPath, 'uploads');
    const firstChunk = Buffer.alloc(shelfUploadChunkSizeBytes, 0x61);
    const secondChunk = Buffer.alloc(shelfUploadChunkSizeBytes, 0x62);
    const lastChunk = Buffer.from('last');
    const content = Buffer.concat([firstChunk, secondChunk, lastChunk]);
    const session = await createChunkedShelfUpload({
      requestedRelativePath: 'Series/book.epub',
      shelfId: 'shelf-1',
      totalSize: content.length,
      uploadsPath,
    });

    await saveChunkedShelfUploadChunk({
      chunkIndex: 1,
      inputStream: toStream(secondChunk),
      shelfId: 'shelf-1',
      uploadId: session.uploadId,
    });
    await saveChunkedShelfUploadChunk({
      chunkIndex: 0,
      inputStream: toStream(firstChunk),
      shelfId: 'shelf-1',
      uploadId: session.uploadId,
    });
    await saveChunkedShelfUploadChunk({
      chunkIndex: 2,
      inputStream: toStream(lastChunk),
      shelfId: 'shelf-1',
      uploadId: session.uploadId,
    });

    const result = await completeChunkedShelfUpload({
      logger: testLogger,
      shelfId: 'shelf-1',
      uploadId: session.uploadId,
      uploadsPath,
    });

    assert.equal(result.fileName, 'book.epub');
    assert.equal(result.status, 'uploaded');
    assert.deepEqual(await fs.promises.readFile(path.join(uploadsPath, 'Series', 'book.epub')), content);
  });
});

test('rejects incomplete chunked uploads', async () => {
  await withTempDirectory(async (tempDirectoryPath) => {
    const session = await createChunkedShelfUpload({
      requestedRelativePath: 'missing.epub',
      shelfId: 'shelf-1',
      totalSize: shelfUploadChunkSizeBytes + 1,
      uploadsPath: path.join(tempDirectoryPath, 'uploads'),
    });

    try {
      await saveChunkedShelfUploadChunk({
        chunkIndex: 0,
        inputStream: toStream(Buffer.alloc(shelfUploadChunkSizeBytes)),
        shelfId: 'shelf-1',
        uploadId: session.uploadId,
      });

      await assert.rejects(
        () => completeChunkedShelfUpload({
          logger: testLogger,
          shelfId: 'shelf-1',
          uploadId: session.uploadId,
          uploadsPath: path.join(tempDirectoryPath, 'uploads'),
        }),
        UploadChunkError,
      );
    } finally {
      await abortChunkedShelfUpload({shelfId: 'shelf-1', uploadId: session.uploadId});
    }
  });
});

test('rejects non-final chunks with the wrong size', async () => {
  const session = await createChunkedShelfUpload({
    requestedRelativePath: 'wrong-size.epub',
    shelfId: 'shelf-1',
    totalSize: shelfUploadChunkSizeBytes + 1,
    uploadsPath: './',
  });

  try {
    await assert.rejects(
      () => saveChunkedShelfUploadChunk({
        chunkIndex: 0,
        inputStream: toStream(Buffer.alloc(shelfUploadChunkSizeBytes - 1)),
        shelfId: 'shelf-1',
        uploadId: session.uploadId,
      }),
      UploadChunkError,
    );
  } finally {
    await abortChunkedShelfUpload({shelfId: 'shelf-1', uploadId: session.uploadId});
  }
});

test('stops chunks that exceed their declared size', async () => {
  const session = await createChunkedShelfUpload({
    requestedRelativePath: 'oversized-chunk.epub',
    shelfId: 'shelf-1',
    totalSize: 4,
    uploadsPath: './',
  });

  try {
    await assert.rejects(
      () => saveChunkedShelfUploadChunk({
        chunkIndex: 0,
        inputStream: toStream(Buffer.from('12345')),
        shelfId: 'shelf-1',
        uploadId: session.uploadId,
      }),
      UploadTooLargeError,
    );
  } finally {
    await abortChunkedShelfUpload({shelfId: 'shelf-1', uploadId: session.uploadId});
  }
});

test('cleans up expired chunked upload sessions', async () => {
  await withTempDirectory(async (tempDirectoryPath) => {
    const session = await createChunkedShelfUpload({
      now: new Date(0),
      requestedRelativePath: 'expired.epub',
      shelfId: 'shelf-1',
      totalSize: 4,
      uploadsPath: path.join(tempDirectoryPath, 'uploads'),
    });

    assert.equal(await cleanupExpiredChunkedShelfUploads(Date.now()), 1);
    await assert.rejects(
      () => completeChunkedShelfUpload({
        logger: testLogger,
        shelfId: 'shelf-1',
        uploadId: session.uploadId,
        uploadsPath: path.join(tempDirectoryPath, 'uploads'),
      }),
      ChunkedUploadNotFoundError,
    );
  });
});

test('aborts chunked uploads by removing their session', async () => {
  await withTempDirectory(async (tempDirectoryPath) => {
    const session = await createChunkedShelfUpload({
      requestedRelativePath: 'aborted.epub',
      shelfId: 'shelf-1',
      totalSize: 5,
      uploadsPath: path.join(tempDirectoryPath, 'uploads'),
    });

    await abortChunkedShelfUpload({shelfId: 'shelf-1', uploadId: session.uploadId});

    await assert.rejects(
      () => completeChunkedShelfUpload({
        logger: testLogger,
        shelfId: 'shelf-1',
        uploadId: session.uploadId,
        uploadsPath: path.join(tempDirectoryPath, 'uploads'),
      }),
      ChunkedUploadNotFoundError,
    );
  });
});

function toStream(content: Buffer) {
  return Readable.from([content]);
}

async function withTempDirectory(callback: (tempDirectoryPath: string) => Promise<void>) {
  const previousLibraryRoots = process.env.KOYOMI_LIBRARY_ROOTS;
  const tempDirectoryPath = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'koyomi-upload-chunk-test-'));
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
