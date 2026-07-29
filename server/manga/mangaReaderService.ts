import fs from 'node:fs';
import path from 'node:path';

import {getReaderZipArchive} from '../archive/readerZipArchiveCache.js';
import {
  getBookContentRevision,
  getBookFileById,
  updateBookFilePageCount,
} from '../books/bookFileRepository.js';
import {getCatalogBookById} from '../books/catalogBookRepository.js';
import {mangaPageAssetsDirectoryPath} from '../dataPaths.js';
import {getReadingProgressForRevision} from '../library/readingProgressQueryService.js';
import {ReaderBookUnavailableError, ReaderResourceUnavailableError} from '../readerErrors.js';
import type {
  BookFileRecord,
  MangaReaderPageTurnDirection,
  MangaReaderPayload,
  MangaReaderPageRecord,
  MangaReaderResolvedPageLayout,
  ReaderChapterRecord,
} from '../types.js';
import {getMangaArchiveImageEntries} from './mangaArchiveScanner.js';
import {getMangaBookVolumeFileRecords} from './mangaVolumeService.js';
import {
  getMangaReaderDisplayPageDimensions,
  renderMangaReaderDisplayPage,
} from './mangaPageLayout.js';
import {
  mangaDoublePageCoverCacheSegment,
  mangaPageLayoutVersion,
  shouldUseDoublePageCoverCacheSegment,
} from './mangaPageLayoutCacheKeys.js';
import {
  getCachedMangaReaderDisplayPageCount,
  getMangaReaderDisplayPages,
} from './mangaPageLayoutCache.js';

export async function getMangaReaderBook(
  bookId: string,
  volumeId?: string,
  pageLayout: MangaReaderResolvedPageLayout = 'original',
  pageTurnDirection: MangaReaderPageTurnDirection = 'rightToLeft',
  doublePageIncludesCover = false,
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

  const contentRevision = getBookContentRevision(bookId);
  const progressVolumeId = volumeId
    ? undefined
    : getReadingProgressForRevision(bookId, contentRevision)?.chapterId;
  const selectedVolume = selectMangaVolume(volumes, volumeId ?? progressVolumeId);
  const archive = await getReaderZipArchive(selectedVolume.bookFile);
  const imageEntries = getMangaArchiveImageEntries(archive);

  if (selectedVolume.bookFile.pageCount !== imageEntries.length) {
    updateBookFilePageCount(selectedVolume.bookFile.id, imageEntries.length);
  }
  const displayPages = await getMangaReaderDisplayPages(
    selectedVolume.bookFile.contentFingerprint,
    imageEntries,
    pageLayout,
    pageTurnDirection,
    doublePageIncludesCover,
  );
  const volumePageCounts = await getMangaReaderVolumePageCounts(
    volumes,
    selectedVolume,
    displayPages.length,
    pageLayout,
    pageTurnDirection,
    doublePageIncludesCover,
  );

  return {
    author: book.author,
    bookId,
    contentRevision,
    pages: buildMangaPageRecords(
      bookId,
      selectedVolume,
      displayPages,
      pageLayout,
      pageTurnDirection,
      doublePageIncludesCover,
    ),
    readerKind: 'manga',
    selectedVolumeId: selectedVolume.id,
    selectedVolumeTitle: selectedVolume.title,
    title: book.title,
    volumes: volumes.map((volume) => toReaderChapterRecord(volume, volumePageCounts.get(volume.id))),
  };
}

export async function getMangaReaderPage(
  bookId: string,
  volumeId: string,
  pageIndex: number,
  pageLayout: MangaReaderResolvedPageLayout = 'original',
  pageTurnDirection: MangaReaderPageTurnDirection = 'rightToLeft',
  doublePageIncludesCover = false,
) {
  const book = getCatalogBookById(bookId);
  const bookFile = getBookFileById(volumeId);

  if (!book || book.bookType !== 'Manga' || !bookFile || bookFile.bookId !== book.id || bookFile.isMissing) {
    throw new ReaderResourceUnavailableError('Manga page not found.');
  }

  const cachePath = getMangaPageCachePath(
    bookFile,
    pageLayout,
    pageTurnDirection,
    doublePageIncludesCover,
    pageIndex,
  );

  if (fs.existsSync(cachePath)) {
    return {
      buffer: await fs.promises.readFile(cachePath),
      contentType: 'image/webp',
    };
  }

  const archive = await getReaderZipArchive(bookFile);
  const imageEntries = getMangaArchiveImageEntries(archive);

  if (bookFile.pageCount !== imageEntries.length) {
    updateBookFilePageCount(bookFile.id, imageEntries.length);
  }
  const displayPages = await getMangaReaderDisplayPages(
    bookFile.contentFingerprint,
    imageEntries,
    pageLayout,
    pageTurnDirection,
    doublePageIncludesCover,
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

async function getMangaReaderVolumePageCounts(
  volumes: MangaReaderVolumeRecord[],
  selectedVolume: MangaReaderVolumeRecord,
  selectedVolumePageCount: number,
  pageLayout: MangaReaderResolvedPageLayout,
  pageTurnDirection: MangaReaderPageTurnDirection,
  doublePageIncludesCover: boolean,
) {
  const pageCountEntries = await Promise.all(volumes.map(async (volume) => {
    if (volume.id === selectedVolume.id) {
      return [volume.id, selectedVolumePageCount] as const;
    }

    const pageCount = await getCachedMangaReaderDisplayPageCount(
      volume.bookFile.contentFingerprint,
      volume.bookFile.pageCount,
      pageLayout,
      pageTurnDirection,
      doublePageIncludesCover,
    );

    return pageCount === null ? null : [volume.id, pageCount] as const;
  }));

  return new Map(pageCountEntries.filter((entry): entry is readonly [string, number] => entry !== null));
}

function buildMangaPageRecords(
  bookId: string,
  volume: MangaReaderVolumeRecord,
  displayPages: Awaited<ReturnType<typeof getMangaReaderDisplayPages>>,
  pageLayout: MangaReaderResolvedPageLayout,
  pageTurnDirection: MangaReaderPageTurnDirection,
  doublePageIncludesCover: boolean,
): MangaReaderPageRecord[] {
  return displayPages.map((displayPage) => {
    const dimensions = getMangaReaderDisplayPageDimensions(displayPage);

    return {
      height: dimensions.height,
      imageUrl: buildMangaPageUrl(
        bookId,
        volume,
        displayPage.index,
        pageLayout,
        pageTurnDirection,
        doublePageIncludesCover,
      ),
      index: displayPage.index,
      sourcePageIndexes: displayPage.sourcePageIndexes,
      width: dimensions.width,
    };
  });
}

function buildMangaPageUrl(
  bookId: string,
  volume: MangaReaderVolumeRecord,
  pageIndex: number,
  pageLayout: MangaReaderResolvedPageLayout,
  pageTurnDirection: MangaReaderPageTurnDirection,
  doublePageIncludesCover: boolean,
) {
  const searchParams = new URLSearchParams({
    pageLayout,
    pageTurnDirection,
    v: volume.bookFile.contentFingerprint,
  });

  if (pageLayout === 'double' && doublePageIncludesCover) {
    searchParams.set('doublePageIncludesCover', 'true');
    searchParams.set('layoutVersion', String(mangaPageLayoutVersion));
  }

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
  doublePageIncludesCover: boolean,
  pageIndex: number,
) {
  const pathSegments = [
    mangaPageAssetsDirectoryPath,
    bookFile.contentFingerprint,
    pageLayout,
    pageTurnDirection,
  ];

  if (shouldUseDoublePageCoverCacheSegment(pageLayout, doublePageIncludesCover)) {
    pathSegments.push(mangaDoublePageCoverCacheSegment);
  }

  return path.join(
    ...pathSegments,
    `${pageIndex}.webp`,
  );
}
