import fs from 'node:fs';

import JSZip from 'jszip';

interface ZipArchiveCacheEntry {
  archive: JSZip;
  sourceBytes: number;
  sourceId: string;
}

export interface ZipArchiveCacheInput {
  cacheKey: string;
  filePath: string;
  sourceBytes: number;
  sourceId: string;
}

interface ZipArchiveCacheOptions {
  loadArchive?: (filePath: string) => Promise<JSZip>;
  maxEntries: number;
  maxSourceBytes: number;
}

export class ZipArchiveCache {
  private readonly entries = new Map<string, ZipArchiveCacheEntry>();
  private readonly inflightLoads = new Map<string, Promise<JSZip>>();
  private readonly loadArchive: (filePath: string) => Promise<JSZip>;
  private readonly maxEntries: number;
  private readonly maxSourceBytes: number;
  private totalSourceBytes = 0;

  constructor(options: ZipArchiveCacheOptions) {
    this.loadArchive = options.loadArchive ?? loadZipArchive;
    this.maxEntries = options.maxEntries;
    this.maxSourceBytes = options.maxSourceBytes;
  }

  get entryCount() {
    return this.entries.size;
  }

  get sourceBytes() {
    return this.totalSourceBytes;
  }

  async get(input: ZipArchiveCacheInput) {
    const cachedEntry = this.entries.get(input.cacheKey);

    if (cachedEntry) {
      this.touch(input.cacheKey, cachedEntry);
      return cachedEntry.archive;
    }

    const inflightLoad = this.inflightLoads.get(input.cacheKey);

    if (inflightLoad !== undefined) {
      return inflightLoad;
    }

    const load = this.load(input);

    this.inflightLoads.set(input.cacheKey, load);

    try {
      return await load;
    } finally {
      this.inflightLoads.delete(input.cacheKey);
    }
  }

  clear() {
    this.entries.clear();
    this.totalSourceBytes = 0;
  }

  private async load(input: ZipArchiveCacheInput) {
    const archive = await this.loadArchive(input.filePath);

    this.removeObsoleteSourceEntries(input.sourceId, input.cacheKey);

    if (input.sourceBytes <= this.maxSourceBytes && this.maxEntries > 0) {
      this.entries.set(input.cacheKey, {
        archive,
        sourceBytes: input.sourceBytes,
        sourceId: input.sourceId,
      });
      this.totalSourceBytes += input.sourceBytes;
      this.trim();
    }

    return archive;
  }

  private removeObsoleteSourceEntries(sourceId: string, currentCacheKey: string) {
    for (const [cacheKey, entry] of this.entries) {
      if (entry.sourceId === sourceId && cacheKey !== currentCacheKey) {
        this.remove(cacheKey, entry);
      }
    }
  }

  private trim() {
    while (this.entries.size > this.maxEntries || this.totalSourceBytes > this.maxSourceBytes) {
      const oldestEntry = this.entries.entries().next().value as [string, ZipArchiveCacheEntry] | undefined;

      if (!oldestEntry) {
        return;
      }

      this.remove(oldestEntry[0], oldestEntry[1]);
    }
  }

  private touch(cacheKey: string, entry: ZipArchiveCacheEntry) {
    this.entries.delete(cacheKey);
    this.entries.set(cacheKey, entry);
  }

  private remove(cacheKey: string, entry: ZipArchiveCacheEntry) {
    this.entries.delete(cacheKey);
    this.totalSourceBytes -= entry.sourceBytes;
  }
}

async function loadZipArchive(filePath: string) {
  return JSZip.loadAsync(await fs.promises.readFile(filePath));
}
