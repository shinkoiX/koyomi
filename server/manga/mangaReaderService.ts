import fs from 'node:fs';
import path from 'node:path';

import sharp from 'sharp';

import {getBookFileById} from '../books/bookFileRepository.js';
import {getCatalogBookById} from '../books/catalogBookRepository.js';
import {mangaPageAssetsDirectoryPath} from '../dataPaths.js';
import {getReadingProgress} from '../library/readingProgressRepository.js';
import {resolveStoredShelfPath} from '../pathUtils.js';
import {ReaderBookUnavailableError, ReaderResourceUnavailableError} from '../readerErrors.js';
import type {BookFileRecord, MangaReaderPayload, MangaReaderPageRecord, ReaderChapterRecord} from '../types.js';
import {readMangaArchiveImageEntries} from './mangaArchiveScanner.js';
import {getMangaBookVolumeRecords, type MangaBookVolumeRecord} from './mangaVolumeService.js';

export async function getMangaReaderBook(bookId: string, volumeId?: string): Promise<MangaReaderPayload | null> {
  const book = getCatalogBookById(bookId);

  if (!book) {
    return null;
  }

  if (book.bookType !== 'Manga') {
    throw new ReaderBookUnavailableError('This book is not a manga.');
  }

  const volumes = await getMangaBookVolumeRecords(bookId);

  if (volumes.length === 0) {
    throw new ReaderBookUnavailableError('This manga does not contain readable volumes.');
  }

  const progressVolumeId = volumeId ? undefined : getReadingProgress(bookId)?.chapterId;
  const selectedVolume = selectMangaVolume(volumes, volumeId ?? progressVolumeId);

  return {
    author: book.author,
    bookId,
    pages: buildMangaPageRecords(bookId, selectedVolume),
    readerKind: 'manga',
    selectedVolumeId: selectedVolume.id,
    selectedVolumeTitle: selectedVolume.title,
    title: book.title,
    volumes: volumes.map(toReaderChapterRecord),
  };
}

export async function getMangaReaderPage(bookId: string, volumeId: string, pageIndex: number) {
  const book = getCatalogBookById(bookId);
  const bookFile = getBookFileById(volumeId);

  if (!book || book.bookType !== 'Manga' || !bookFile || bookFile.bookId !== book.id || bookFile.isMissing) {
    throw new ReaderResourceUnavailableError('Manga page not found.');
  }

  const archivePath = resolveStoredShelfPath(bookFile.storedPath);
  const imageEntries = await readMangaArchiveImageEntries(archivePath);
  const imageEntry = imageEntries[pageIndex];

  if (!imageEntry) {
    throw new ReaderResourceUnavailableError('Manga page not found.');
  }

  const cachePath = getMangaPageCachePath(bookFile, pageIndex);

  if (!fs.existsSync(cachePath)) {
    await fs.promises.mkdir(path.dirname(cachePath), {recursive: true});
    await sharp(await imageEntry.async('nodebuffer'))
      .rotate()
      .webp({quality: 85})
      .toFile(cachePath);
  }

  return {
    buffer: await fs.promises.readFile(cachePath),
    contentType: 'image/webp',
  };
}

function selectMangaVolume(volumes: MangaBookVolumeRecord[], volumeId?: string) {
  if (volumeId) {
    const requestedVolume = volumes.find((volume) => volume.id === volumeId);

    if (requestedVolume) {
      return requestedVolume;
    }
  }

  return volumes[0];
}

function buildMangaPageRecords(bookId: string, volume: MangaBookVolumeRecord): MangaReaderPageRecord[] {
  return Array.from({length: volume.pageCount}, (_, index) => ({
    imageUrl: buildMangaPageUrl(bookId, volume, index),
    index,
  }));
}

function buildMangaPageUrl(bookId: string, volume: MangaBookVolumeRecord, pageIndex: number) {
  return [
    '/api/books',
    encodeURIComponent(bookId),
    'manga/volumes',
    encodeURIComponent(volume.id),
    'pages',
    `${pageIndex}.webp?v=${encodeURIComponent(volume.bookFile.contentFingerprint)}`,
  ].join('/');
}

function toReaderChapterRecord(volume: MangaBookVolumeRecord): ReaderChapterRecord {
  return {
    coverThumbnail: volume.coverThumbnail,
    id: volume.id,
    order: volume.order,
    pageCount: volume.pageCount,
    title: volume.title,
  };
}

function getMangaPageCachePath(bookFile: BookFileRecord, pageIndex: number) {
  return path.join(mangaPageAssetsDirectoryPath, bookFile.contentFingerprint, `${pageIndex}.webp`);
}
