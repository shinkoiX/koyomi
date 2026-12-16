import fs from 'node:fs';
import path from 'node:path';

import {getReaderZipArchive, getReaderZipArchiveVersion} from '../archive/readerZipArchiveCache.js';
import {resolveStoredShelfPath} from '../pathUtils.js';
import type {BookFileRecord} from '../types.js';
import type {MangaFormatKind, MangaVolumeSource} from './mangaSourceTypes.js';
import {openDirectoryMangaSource} from './sources/directoryMangaSource.js';
import {createEpubMangaSource, openEpubMangaSource} from './sources/epubMangaSource.js';
import {openPdfMangaSource} from './sources/pdfMangaSource.js';
import {openRarMangaSource} from './sources/rarMangaSource.js';
import {openSevenZipMangaSource} from './sources/sevenZipMangaSource.js';
import {createZipMangaSource, openZipMangaSource} from './sources/zipMangaSource.js';

interface CachedMangaSourceEntry {
  source: MangaVolumeSource;
  sourceBytes: number;
  sourceId: string;
}

const maxCachedNonZipSources = 6;
const maxCachedNonZipSourceBytes = 128 * 1024 * 1024;
const cachedMangaSources = new Map<string, CachedMangaSourceEntry>();
const inflightMangaSourceLoads = new Map<string, Promise<MangaVolumeSource>>();
let totalCachedNonZipSourceBytes = 0;

export async function openMangaVolumeSource(filePath: string): Promise<MangaVolumeSource> {
  const format = await detectMangaFormat(filePath);

  switch (format) {
    case 'directory':
      return openDirectoryMangaSource(filePath);
    case 'pdf':
      return openPdfMangaSource(filePath);
    case 'rar':
      return openRarMangaSource(filePath);
    case '7z':
      return openSevenZipMangaSource(filePath);
    case 'epub':
      return openEpubMangaSource(filePath);
    case 'zip':
      return openZipMangaSource(filePath);
  }
}

export async function getCachedMangaVolumeSource(bookFile: BookFileRecord): Promise<MangaVolumeSource> {
  const filePath = resolveStoredShelfPath(bookFile.storedPath);
  const format = await detectMangaFormat(filePath);

  if (format === 'directory') {
    return openDirectoryMangaSource(filePath);
  }

  if (format === 'zip') {
    const archive = await getReaderZipArchive(bookFile);
    return createZipMangaSource(archive);
  }

  if (format === 'epub') {
    const archive = await getReaderZipArchive(bookFile);
    return createEpubMangaSource(archive);
  }

  const cacheKey = getReaderZipArchiveVersion(bookFile);
  const cachedEntry = cachedMangaSources.get(cacheKey);

  if (cachedEntry) {
    touchCachedSource(cacheKey, cachedEntry);
    return cachedEntry.source;
  }

  const inflightLoad = inflightMangaSourceLoads.get(cacheKey);

  if (inflightLoad !== undefined) {
    return inflightLoad;
  }

  const loadPromise = loadAndCacheNonZipSource(bookFile, filePath, format, cacheKey);
  inflightMangaSourceLoads.set(cacheKey, loadPromise);

  try {
    return await loadPromise;
  } finally {
    inflightMangaSourceLoads.delete(cacheKey);
  }
}

export function clearMangaSourceCache() {
  for (const entry of cachedMangaSources.values()) {
    entry.source.release?.();
  }

  cachedMangaSources.clear();
  totalCachedNonZipSourceBytes = 0;
}

export async function detectMangaFormat(filePath: string): Promise<MangaFormatKind> {
  const stat = await fs.promises.stat(filePath);

  if (stat.isDirectory()) {
    return 'directory';
  }

  const extension = path.extname(filePath).toLowerCase();
  const header = await readFileMagicHeader(filePath);

  if (isPdfMagic(header)) {
    return 'pdf';
  }

  if (isRarMagic(header)) {
    return 'rar';
  }

  if (isSevenZipMagic(header)) {
    return '7z';
  }

  if (isZipMagic(header)) {
    return extension === '.epub' ? 'epub' : 'zip';
  }

  switch (extension) {
    case '.pdf':
      return 'pdf';
    case '.cbr':
    case '.rar':
      return 'rar';
    case '.cb7':
    case '.7z':
      return '7z';
    case '.epub':
      return 'epub';
    default:
      return 'zip';
  }
}

async function loadAndCacheNonZipSource(
  bookFile: BookFileRecord,
  filePath: string,
  format: Exclude<MangaFormatKind, 'directory' | 'zip' | 'epub'>,
  cacheKey: string,
) {
  const source = format === 'pdf'
    ? await openPdfMangaSource(filePath)
    : format === 'rar'
      ? await openRarMangaSource(filePath)
      : await openSevenZipMangaSource(filePath);

  removeObsoleteSourceEntries(bookFile.id, cacheKey);

  if (bookFile.fileSize <= maxCachedNonZipSourceBytes) {
    cachedMangaSources.set(cacheKey, {
      source,
      sourceBytes: bookFile.fileSize,
      sourceId: bookFile.id,
    });
    totalCachedNonZipSourceBytes += bookFile.fileSize;
    trimCachedSources();
  }

  return source;
}

function removeObsoleteSourceEntries(sourceId: string, currentCacheKey: string) {
  for (const [cacheKey, entry] of cachedMangaSources) {
    if (entry.sourceId === sourceId && cacheKey !== currentCacheKey) {
      evictCachedSource(cacheKey, entry);
    }
  }
}

function trimCachedSources() {
  while (
    cachedMangaSources.size > maxCachedNonZipSources
    || totalCachedNonZipSourceBytes > maxCachedNonZipSourceBytes
  ) {
    const oldestEntry = cachedMangaSources.entries().next().value as [string, CachedMangaSourceEntry] | undefined;

    if (!oldestEntry) {
      return;
    }

    evictCachedSource(oldestEntry[0], oldestEntry[1]);
  }
}

function touchCachedSource(cacheKey: string, entry: CachedMangaSourceEntry) {
  cachedMangaSources.delete(cacheKey);
  cachedMangaSources.set(cacheKey, entry);
}

function evictCachedSource(cacheKey: string, entry: CachedMangaSourceEntry) {
  cachedMangaSources.delete(cacheKey);
  totalCachedNonZipSourceBytes -= entry.sourceBytes;
  entry.source.release?.();
}

async function readFileMagicHeader(filePath: string) {
  const handle = await fs.promises.open(filePath, 'r');

  try {
    const buffer = Buffer.alloc(16);
    const {bytesRead} = await handle.read(buffer, 0, buffer.length, 0);
    return buffer.subarray(0, bytesRead);
  } finally {
    await handle.close();
  }
}

function isPdfMagic(header: Buffer) {
  return header.length >= 5 && header.subarray(0, 5).toString('ascii') === '%PDF-';
}

function isRarMagic(header: Buffer) {
  return header.length >= 7
    && header[0] === 0x52
    && header[1] === 0x61
    && header[2] === 0x72
    && header[3] === 0x21
    && header[4] === 0x1a
    && header[5] === 0x07
    && (header[6] === 0x00 || header[6] === 0x01);
}

function isSevenZipMagic(header: Buffer) {
  return header.length >= 6
    && header[0] === 0x37
    && header[1] === 0x7a
    && header[2] === 0xbc
    && header[3] === 0xaf
    && header[4] === 0x27
    && header[5] === 0x1c;
}

function isZipMagic(header: Buffer) {
  return header.length >= 4
    && header[0] === 0x50
    && header[1] === 0x4b
    && ((header[2] === 0x03 && header[3] === 0x04)
      || (header[2] === 0x05 && header[3] === 0x06)
      || (header[2] === 0x07 && header[3] === 0x08));
}
