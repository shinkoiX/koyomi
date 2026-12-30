import fs from 'node:fs';
import path from 'node:path';

import {
  getBookContentRevision,
  getBookFileById,
  updateBookFilePageCount,
} from '../books/bookFileRepository.js';
import {getCatalogBookById} from '../books/catalogBookRepository.js';
import {mangaPageAssetsDirectoryPath} from '../dataPaths.js';
import {getReadingProgressForRevision} from '../library/readingProgressQueryService.js';
import {listSeriesBooks} from '../metadata/navigationRepository.js';
import {ReaderBookUnavailableError, ReaderResourceUnavailableError} from '../readerErrors.js';
import type {
  BookFileRecord,
  MangaReaderPageTurnDirection,
  MangaReaderPayload,
  MangaReaderPageRecord,
  MangaReaderResolvedPageLayout,
  ReaderChapterRecord,
} from '../types.js';
import {getCachedMangaVolumeSource} from './mangaSourceLoader.js';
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
  options?: {prewarm?: boolean},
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
  const progress = getReadingProgressForRevision(bookId, contentRevision);
  const progressVolumeId = volumeId ? undefined : progress?.chapterId;
  const selectedVolume = selectMangaVolume(volumes, volumeId ?? progressVolumeId);
  const {pages: imageEntries} = await getCachedMangaVolumeSource(selectedVolume.bookFile);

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
  const shouldPrewarm = options?.prewarm ?? !process.env.NODE_TEST_CONTEXT;
  if (shouldPrewarm) {
    const targetDisplayPageIndex = resolveInitialMangaDisplayPageIndex(
      displayPages,
      progress?.chapterId === selectedVolume.id ? progress : null,
    );
    scheduleMangaDisplayPagePrewarm({
      bookFile: selectedVolume.bookFile,
      displayPages,
      doublePageIncludesCover,
      imageEntries,
      pageLayout,
      pageTurnDirection,
      startPageIndex: targetDisplayPageIndex,
    });
  }
  const volumePageCounts = await getMangaReaderVolumePageCounts(
    volumes,
    selectedVolume,
    displayPages.length,
    pageLayout,
    pageTurnDirection,
    doublePageIncludesCover,
  );

  const series = listSeriesBooks(bookId);

  return {
    author: selectedVolume.metadata?.author ?? book.author,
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
    ...(series.length > 1 ? {series} : {}),
    title: selectedVolume.metadata?.title ?? book.title,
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

  const inFlight = inFlightMangaPageRenders.get(cachePath);

  if (inFlight !== undefined) {
    return {
      buffer: await inFlight,
      contentType: 'image/webp',
    };
  }

  const {pages: imageEntries} = await getCachedMangaVolumeSource(bookFile);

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

  const renderedBuffer = await renderAndCacheMangaDisplayPage(cachePath, displayPage, imageEntries);

  return {
    buffer: renderedBuffer,
    contentType: 'image/webp',
  };
}

export async function getMangaReaderSourcePage(
  bookId: string,
  volumeId: string,
  sourcePageIndex: number,
) {
  const book = getCatalogBookById(bookId);
  const bookFile = getBookFileById(volumeId);

  if (!book || book.bookType !== 'Manga' || !bookFile || bookFile.bookId !== book.id || bookFile.isMissing) {
    throw new ReaderResourceUnavailableError('Manga page not found.');
  }

  const {pages: imageEntries} = await getCachedMangaVolumeSource(bookFile);

  if (bookFile.pageCount !== imageEntries.length) {
    updateBookFilePageCount(bookFile.id, imageEntries.length);
  }

  const imageEntry = imageEntries[sourcePageIndex];

  if (!imageEntry) {
    throw new ReaderResourceUnavailableError('Manga page not found.');
  }

  return {
    buffer: await imageEntry.readBuffer(),
    contentType: getMangaSourcePageContentType(imageEntry.extension),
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

    // A cold layout has no manifest yet. Use the scan count without decoding every other volume.
    const count = pageCount ?? volume.bookFile.pageCount;
    return count > 0 ? [volume.id, count] as const : null;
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
      parts: displayPage.parts.map((part) => ({
        ...(part.crop ? {crop: part.crop} : {}),
        height: part.height,
        imageUrl: buildMangaSourcePageUrl(bookId, volume, part.sourcePageIndex),
        width: part.width,
      })),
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

function buildMangaSourcePageUrl(
  bookId: string,
  volume: MangaReaderVolumeRecord,
  sourcePageIndex: number,
) {
  const searchParams = new URLSearchParams({
    v: volume.bookFile.contentFingerprint,
  });

  return `${[
    '/api/books',
    encodeURIComponent(bookId),
    'manga/volumes',
    encodeURIComponent(volume.id),
    'source-pages',
    String(sourcePageIndex),
  ].join('/')}?${searchParams.toString()}`;
}

function getMangaSourcePageContentType(extension: string) {
  switch (extension.toLowerCase()) {
    case '.jpg':
    case '.jpeg':
      return 'image/jpeg';
    case '.png':
      return 'image/png';
    case '.webp':
      return 'image/webp';
    case '.avif':
      return 'image/avif';
    case '.gif':
      return 'image/gif';
    case '.bmp':
      return 'image/bmp';
    case '.tif':
    case '.tiff':
      return 'image/tiff';
    default:
      return 'application/octet-stream';
  }
}

function toReaderChapterRecord(volume: MangaReaderVolumeRecord, pageCountOverride?: number): ReaderChapterRecord {
  const chapter: ReaderChapterRecord = {
    id: volume.id,
    order: volume.order,
    title: volume.title,
    ...(volume.volume && {volume: volume.volume}),
    ...(volume.navigation ? {navigation: volume.navigation} : {}),
  };

  if (pageCountOverride !== undefined) {
    chapter.pageCount = pageCountOverride;
  }

  return chapter;
}

interface MangaReaderVolumeRecord extends ReaderChapterRecord {
  bookFile: BookFileRecord;
}

const mangaPrewarmPageCount = 3;
const inFlightMangaPageRenders = new Map<string, Promise<Buffer>>();
const activeMangaPrewarms = new Set<Promise<void>>();

export async function flushMangaPagePrewarms() {
  await Promise.allSettled(Array.from(activeMangaPrewarms));
}

function renderAndCacheMangaDisplayPage(
  cachePath: string,
  displayPage: Awaited<ReturnType<typeof getMangaReaderDisplayPages>>[number],
  imageEntries: Awaited<ReturnType<typeof getCachedMangaVolumeSource>>['pages'],
): Promise<Buffer> {
  const existing = inFlightMangaPageRenders.get(cachePath);

  if (existing !== undefined) {
    return existing;
  }

  const renderPromise = (async () => {
    if (fs.existsSync(cachePath)) {
      return fs.promises.readFile(cachePath);
    }

    const renderedBuffer = await renderMangaReaderDisplayPage(displayPage, imageEntries);
    await fs.promises.mkdir(path.dirname(cachePath), {recursive: true});
    await fs.promises.writeFile(cachePath, renderedBuffer);
    return renderedBuffer;
  })().finally(() => {
    inFlightMangaPageRenders.delete(cachePath);
  });

  inFlightMangaPageRenders.set(cachePath, renderPromise);
  return renderPromise;
}

function resolveInitialMangaDisplayPageIndex(
  displayPages: Awaited<ReturnType<typeof getMangaReaderDisplayPages>>,
  progress: ReturnType<typeof getReadingProgressForRevision>,
) {
  if (!progress) {
    return 0;
  }

  const sourcePageIndex = Math.max(0, Math.trunc(progress.paragraphIndex));
  const sourcePageOffset = Math.max(0, Math.trunc(progress.paragraphOffsetPx));
  const matches = displayPages.filter((page) => page.sourcePageIndexes.includes(sourcePageIndex));

  if (matches.length === 0) {
    return 0;
  }

  const target = matches[Math.min(sourcePageOffset, matches.length - 1)];
  return target?.index ?? 0;
}

function scheduleMangaDisplayPagePrewarm(input: {
  bookFile: BookFileRecord;
  displayPages: Awaited<ReturnType<typeof getMangaReaderDisplayPages>>;
  doublePageIncludesCover: boolean;
  imageEntries: Awaited<ReturnType<typeof getCachedMangaVolumeSource>>['pages'];
  pageLayout: MangaReaderResolvedPageLayout;
  pageTurnDirection: MangaReaderPageTurnDirection;
  startPageIndex: number;
}) {
  const pagesToPrewarm = input.displayPages.slice(
    input.startPageIndex,
    input.startPageIndex + mangaPrewarmPageCount,
  );

  if (pagesToPrewarm.length === 0) {
    return;
  }

  const task = (async () => {
    for (const displayPage of pagesToPrewarm) {
      if (!fs.existsSync(input.bookFile.storedPath)) {
        return;
      }

      const cachePath = getMangaPageCachePath(
        input.bookFile,
        input.pageLayout,
        input.pageTurnDirection,
        input.doublePageIncludesCover,
        displayPage.index,
      );

      if (fs.existsSync(cachePath)) {
        continue;
      }

      await renderAndCacheMangaDisplayPage(cachePath, displayPage, input.imageEntries);
    }
  })()
    .catch(() => undefined)
    .finally(() => {
      activeMangaPrewarms.delete(task);
    });

  activeMangaPrewarms.add(task);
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
