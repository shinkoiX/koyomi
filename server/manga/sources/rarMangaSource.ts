import fs from 'node:fs';
import path from 'node:path';

import {createExtractorFromData} from 'node-unrar-js';

import {compareNaturalText} from '../../sortUtils.js';
import {isMangaImagePath, type MangaPageEntry, type MangaVolumeSource} from '../mangaSourceTypes.js';

const maxSolidCacheBytes = 128 * 1024 * 1024;
let unrarLockTail: Promise<void> = Promise.resolve();

interface PendingRarReadRequest {
  entryName: string;
  reject: (error: unknown) => void;
  resolve: (buffer: Buffer) => void;
}

export async function openRarMangaSource(filePath: string): Promise<MangaVolumeSource> {
  const fileBuffer = await fs.promises.readFile(filePath);
  const archiveData = toArrayBuffer(fileBuffer);
  const {headers, isSolid} = await runWithUnrarLock(async () => {
    const extractor = await createExtractorFromData({data: archiveData});
    const list = extractor.getFileList();

    return {
      headers: [...list.fileHeaders]
        .filter((header) => !header.flags.directory && isMangaImagePath(header.name))
        .sort((left, right) => compareNaturalText(left.name, right.name)),
      isSolid: list.arcHeader.flags.solid,
    };
  });

  if (headers.length === 0) {
    throw new Error('Manga archive does not contain readable image pages.');
  }

  const totalUnpackedBytes = headers.reduce((total, header) => total + header.unpSize, 0);
  const shouldCacheAll = isSolid && totalUnpackedBytes <= maxSolidCacheBytes;
  let extractedMapPromise: Promise<Map<string, Buffer>> | null = null;
  let pendingBatch: PendingRarReadRequest[] = [];
  let batchScheduled = false;

  const extractEntries = (targetNames: ReadonlySet<string>) => runWithUnrarLock(async () => {
    const extractor = await createExtractorFromData({data: archiveData});
    const extracted = extractor.extract({
      files: (fileHeader) => !fileHeader.flags.directory && targetNames.has(fileHeader.name),
    });
    const pageBuffers = new Map<string, Buffer>();

    for (const file of extracted.files) {
      if (file.extraction) {
        pageBuffers.set(file.fileHeader.name, Buffer.from(file.extraction));
      }
    }

    return pageBuffers;
  });

  const extractAllPages = () => {
    if (extractedMapPromise === null) {
      const allNames = new Set(headers.map((header) => header.name));
      extractedMapPromise = extractEntries(allNames);
    }

    return extractedMapPromise;
  };

  const scheduleRead = (entryName: string) => new Promise<Buffer>((resolve, reject) => {
    pendingBatch.push({entryName, reject, resolve});

    if (batchScheduled) {
      return;
    }

    batchScheduled = true;
    queueMicrotask(() => {
      const batch = pendingBatch;
      pendingBatch = [];
      batchScheduled = false;
      void executeRarBatch(batch, extractEntries);
    });
  });

  const pages: MangaPageEntry[] = headers.map((header) => ({
    extension: path.posix.extname(header.name.replace(/\\/g, '/')).toLowerCase(),
    name: header.name,
    readBuffer: async () => {
      if (shouldCacheAll) {
        const allPages = await extractAllPages();
        const pageBuffer = allPages.get(header.name);

        if (!pageBuffer) {
          throw new Error(`Manga RAR page not found: ${header.name}`);
        }

        return pageBuffer;
      }

      return scheduleRead(header.name);
    },
  }));

  return {
    pages,
    release: () => {
      extractedMapPromise = null;
    },
  };
}

async function executeRarBatch(
  batch: PendingRarReadRequest[],
  extractEntries: (targetNames: ReadonlySet<string>) => Promise<Map<string, Buffer>>,
) {
  try {
    const targetNames = new Set(batch.map((request) => request.entryName));
    const extractedBuffers = await extractEntries(targetNames);

    for (const request of batch) {
      const buffer = extractedBuffers.get(request.entryName);

      if (!buffer) {
        request.reject(new Error(`Manga RAR page not found: ${request.entryName}`));
      } else {
        request.resolve(buffer);
      }
    }
  } catch (error) {
    for (const request of batch) {
      request.reject(error);
    }
  }
}

// node-unrar-js shares a single WASM module instance across extractors, so serialize all calls.
async function runWithUnrarLock<T>(operation: () => Promise<T>): Promise<T> {
  const previous = unrarLockTail;
  let releaseLock!: () => void;
  unrarLockTail = new Promise<void>((resolve) => {
    releaseLock = resolve;
  });

  await previous;

  try {
    return await operation();
  } finally {
    releaseLock();
  }
}

function toArrayBuffer(buffer: Buffer): ArrayBuffer {
  return buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength) as ArrayBuffer;
}
