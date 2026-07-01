import fs from 'node:fs';
import path from 'node:path';

import {getBookFileById} from '../books/bookFileRepository.js';
import {getCatalogBookById} from '../books/catalogBookRepository.js';
import {mangaPageAssetsDirectoryPath} from '../dataPaths.js';
import {getReadingProgress} from '../library/readingProgressRepository.js';
import {resolveStoredShelfPath} from '../pathUtils.js';
import {ReaderBookUnavailableError, ReaderResourceUnavailableError} from '../readerErrors.js';
import type {
  BookFileRecord,
  MangaReaderPageTurnDirection,
  MangaReaderPayload,
  MangaReaderPageRecord,
  MangaReaderResolvedPageLayout,
  ReaderChapterRecord,
} from '../types.js';
import {readMangaArchiveImageEntries} from './mangaArchiveScanner.js';
import {getMangaBookVolumeFileRecords} from './mangaVolumeService.js';
import {
  renderMangaReaderDisplayPage,
} from './mangaPageLayout.js';
import {getMangaReaderDisplayPages} from './mangaPageLayoutCache.js';

export async function getMangaReaderBook(
  bookId: string,
  volumeId?: string,
  pageLayout: MangaReaderResolvedPageLayout = 'original',
  pageTurnDirection: MangaReaderPageTurnDirection = 'rightToLeft',
): Promise<MangaReaderPayload | null> {
  const book = getCatalogBookById(bookId);

  if (!book) {
    return null;
  }

  if (book.bookType !== 'Manga') {
    throw new ReaderBookUnavailableError('This book is not a manga.');
  }

  const volumes = getMangaBookVolumeFileRecords(bookId);

  if (volumes.length === 0) {
    throw new ReaderBookUnavailableError('This manga does not contain readable volumes.');
  }

  const progressVolumeId = volumeId ? undefined : getReadingProgress(bookId)?.chapterId;
  const selectedVolume = selectMangaVolume(volumes, volumeId ?? progressVolumeId);
  const archivePath = resolveStoredShelfPath(selectedVolume.bookFile.storedPath);
  const imageEntries = await readMangaArchiveImageEntries(archivePath);
  const displayPages = await getMangaReaderDisplayPages(
    selectedVolume.bookFile.contentFingerprint,
    imageEntries,
    pageLayout,
    pageTurnDirection,
  );

  return {
    author: book.author,
    bookId,
    pages: buildMangaPageRecords(bookId, selectedVolume, displayPages, pageLayout, pageTurnDirection),
    readerKind: 'manga',
    selectedVolumeId: selectedVolume.id,
    selectedVolumeTitle: selectedVolume.title,
    title: book.title,
    volumes: volumes.map((volume) => toReaderChapterRecord(
      volume,
      volume.id === selectedVolume.id ? displayPages.length : undefined,
    )),
  };
}

export async function getMangaReaderPage(
  bookId: string,
  volumeId: string,
  pageIndex: number,
  pageLayout: MangaReaderResolvedPageLayout = 'original',
  pageTurnDirection: MangaReaderPageTurnDirection = 'rightToLeft',
) {
  const book = getCatalogBookById(bookId);
  const bookFile = getBookFileById(volumeId);

  if (!book || book.bookType !== 'Manga' || !bookFile || bookFile.bookId !== book.id || bookFile.isMissing) {
    throw new ReaderResourceUnavailableError('Manga page not found.');
  }

  const cachePath = getMangaPageCachePath(bookFile, pageLayout, pageTurnDirection, pageIndex);

  if (fs.existsSync(cachePath)) {
    return {
      buffer: await fs.promises.readFile(cachePath),
      contentType: 'image/webp',
    };
  }

  const archivePath = resolveStoredShelfPath(bookFile.storedPath);
  const imageEntries = await readMangaArchiveImageEntries(archivePath);
  const displayPages = await getMangaReaderDisplayPages(
    bookFile.contentFingerprint,
    imageEntries,
    pageLayout,
    pageTurnDirection,
  );
  const displayPage = displayPages[pageIndex];

  if (!displayPage) {
    throw new ReaderResourceUnavailableError('Manga page not found.');
  }

  await fs.promises.mkdir(path.dirname(cachePath), {recursive: true});
  await fs.promises.writeFile(cachePath, await renderMangaReaderDisplayPage(displayPage, imageEntries));

  return {
    buffer: await fs.promises.readFile(cachePath),
    contentType: 'image/webp',
  };
}

function selectMangaVolume(volumes: MangaReaderVolumeRecord[], volumeId?: string) {
  if (volumeId) {
    const requestedVolume = volumes.find((volume) => volume.id === volumeId);

    if (requestedVolume) {
      return requestedVolume;
    }
  }

  return volumes[0];
}

function buildMangaPageRecords(
  bookId: string,
  volume: MangaReaderVolumeRecord,
  displayPages: Awaited<ReturnType<typeof getMangaReaderDisplayPages>>,
  pageLayout: MangaReaderResolvedPageLayout,
  pageTurnDirection: MangaReaderPageTurnDirection,
): MangaReaderPageRecord[] {
  return displayPages.map((displayPage) => ({
    imageUrl: buildMangaPageUrl(bookId, volume, displayPage.index, pageLayout, pageTurnDirection),
    index: displayPage.index,
    sourcePageIndexes: displayPage.sourcePageIndexes,
  }));
}

function buildMangaPageUrl(
  bookId: string,
  volume: MangaReaderVolumeRecord,
  pageIndex: number,
  pageLayout: MangaReaderResolvedPageLayout,
  pageTurnDirection: MangaReaderPageTurnDirection,
) {
  const searchParams = new URLSearchParams({
    pageLayout,
    pageTurnDirection,
    v: volume.bookFile.contentFingerprint,
  });

  return `${[
    '/api/books',
    encodeURIComponent(bookId),
    'manga/volumes',
    encodeURIComponent(volume.id),
    'pages',
    `${pageIndex}.webp`,
  ].join('/')}?${searchParams.toString()}`;
}

function toReaderChapterRecord(volume: MangaReaderVolumeRecord, pageCountOverride?: number): ReaderChapterRecord {
  const chapter: ReaderChapterRecord = {
    id: volume.id,
    order: volume.order,
    title: volume.title,
  };

  if (pageCountOverride !== undefined) {
    chapter.pageCount = pageCountOverride;
  } else if (volume.pageCount !== undefined) {
    chapter.pageCount = volume.pageCount;
  }

  return chapter;
}

interface MangaReaderVolumeRecord extends ReaderChapterRecord {
  bookFile: BookFileRecord;
}

function getMangaPageCachePath(
  bookFile: BookFileRecord,
  pageLayout: MangaReaderResolvedPageLayout,
  pageTurnDirection: MangaReaderPageTurnDirection,
  pageIndex: number,
) {
  return path.join(
    mangaPageAssetsDirectoryPath,
    bookFile.contentFingerprint,
    pageLayout,
    pageTurnDirection,
    `${pageIndex}.webp`,
  );
}
