import type {BookFileRecord} from '../types.js';
import {resolveStoredShelfPath} from '../pathUtils.js';
import {ZipArchiveCache} from './zipArchiveCache.js';

const readerArchiveCacheMaxEntries = 16;
const readerArchiveCacheMaxSourceBytes = 128 * 1024 * 1024;
const readerZipArchiveCache = new ZipArchiveCache({
  maxEntries: readerArchiveCacheMaxEntries,
  maxSourceBytes: readerArchiveCacheMaxSourceBytes,
});

export function getReaderZipArchive(bookFile: BookFileRecord) {
  return readerZipArchiveCache.get({
    cacheKey: getReaderZipArchiveVersion(bookFile),
    filePath: resolveStoredShelfPath(bookFile.storedPath),
    sourceBytes: bookFile.fileSize,
    sourceId: bookFile.id,
  });
}

export function getReaderZipArchiveVersion(bookFile: BookFileRecord) {
  return [
    bookFile.id,
    bookFile.contentFingerprint,
    bookFile.fileMtime,
    bookFile.fileSize,
  ].join(':');
}

export function clearReaderZipArchiveCache() {
  readerZipArchiveCache.clear();
}
