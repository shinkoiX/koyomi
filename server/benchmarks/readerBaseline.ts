import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {performance} from 'node:perf_hooks';

import {
  createReaderBaselineFixtureFiles,
  readerBaselineFixtureDefinition,
} from './readerBaselineFixtures.js';

process.env.LOG_STDOUT = 'false';

interface TimedResult<T> {
  durationMs: number;
  value: T;
}

const tempDirectoryPath = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'koyomi-reader-baseline-'));
const originalCwd = process.cwd();

try {
  process.chdir(tempDirectoryPath);

  const fixtureFiles = await createReaderBaselineFixtureFiles(tempDirectoryPath);
  const archiveReadCounter = startArchiveReadCounter();
  const {createBook} = await import('../books/bookRepository.js');
  const {createBookFile} = await import('../books/bookFileRepository.js');
  const {getReaderBook, getReaderResource} = await import('../epub/epubReaderService.js');
  const {createShelf} = await import('../library/shelfRepository.js');
  const {getMangaReaderBook, getMangaReaderPage} = await import('../manga/mangaReaderService.js');
  const novelShelf = createShelf({
    bookType: 'NovelPublished',
    name: 'Reader Baseline Novels',
    uploadsPath: './library/uploads',
    watchedPath: '',
  });
  const mangaShelf = createShelf({
    bookType: 'Manga',
    name: 'Reader Baseline Manga',
    uploadsPath: './library/uploads',
    watchedPath: '',
  });
  const novel = createBaselineBook(createBook, novelShelf.id, 'reader-baseline-epub', 'Reader Performance Baseline');
  const manga = createBaselineBook(createBook, mangaShelf.id, 'reader-baseline-manga', 'Reader Manga Baseline');
  const epubStats = await fs.promises.stat(fixtureFiles.epub.filePath);

  createBookFile({
    bookId: novel.id,
    contentFingerprint: 'reader-baseline-epub',
    fileMtime: epubStats.mtimeMs,
    fileName: path.basename(fixtureFiles.epub.filePath),
    fileSize: epubStats.size,
    lastScannedAt: new Date().toISOString(),
    shelfId: novelShelf.id,
    sourceType: 'upload',
    storedPath: './library/uploads/reader-baseline.epub',
  });

  const mangaVolumeIds: string[] = [];

  for (const volume of fixtureFiles.mangaVolumes) {
    const stats = await fs.promises.stat(volume.filePath);
    const bookFile = createBookFile({
      bookId: manga.id,
      contentFingerprint: `reader-baseline-manga-${volume.volumeNumber}`,
      fileMtime: stats.mtimeMs,
      fileName: path.basename(volume.filePath),
      fileSize: stats.size,
      pageCount: readerBaselineFixtureDefinition.mangaPageCountPerVolume,
      lastScannedAt: new Date().toISOString(),
      shelfId: mangaShelf.id,
      sourceType: 'upload',
      storedPath: `./library/uploads/${path.basename(volume.filePath)}`,
    });

    mangaVolumeIds.push(bookFile.id);
  }

  collectGarbage();
  const heapBeforeBytes = process.memoryUsage().heapUsed;
  archiveReadCounter.reset();
  const epubColdOpen = await measure(() => getReaderBook(novel.id));
  const epubColdOpenArchiveReads = archiveReadCounter.epubReads;
  assertReaderPayload(epubColdOpen.value, readerBaselineFixtureDefinition.epubChapterCount);

  const middleChapterId = `chapter-${Math.floor(readerBaselineFixtureDefinition.epubChapterCount / 2)}`;
  archiveReadCounter.reset();
  const epubWarmChapterOpen = await measure(() => getReaderBook(novel.id, middleChapterId));
  const epubWarmChapterArchiveReads = archiveReadCounter.epubReads;
  assertReaderPayload(epubWarmChapterOpen.value, readerBaselineFixtureDefinition.epubChapterCount);

  archiveReadCounter.reset();
  const epubResourceReads = await measure(async () => {
    for (let index = 0; index < 12; index += 1) {
      await getReaderResource(novel.id, `images/illustration-${index}.jpg`);
    }
  });
  const epubResourceArchiveReads = archiveReadCounter.epubReads;
  collectGarbage();
  const heapAfterEpubBytes = process.memoryUsage().heapUsed;
  archiveReadCounter.reset();
  const mangaSeriesOpen = await measure(() => getMangaReaderBook(manga.id, mangaVolumeIds[0]));
  const mangaSeriesOpenArchiveReads = archiveReadCounter.mangaReads;

  if (!mangaSeriesOpen.value) {
    throw new Error('Manga baseline payload was not created.');
  }

  archiveReadCounter.reset();
  const mangaFirstPageRender = await measure(() => getMangaReaderPage(manga.id, mangaVolumeIds[0], 0));
  const mangaFirstPageRenderArchiveReads = archiveReadCounter.mangaReads;
  archiveReadCounter.reset();
  const mangaCachedPageRead = await measure(() => getMangaReaderPage(manga.id, mangaVolumeIds[0], 0));
  const mangaCachedPageReadArchiveReads = archiveReadCounter.mangaReads;
  assertArchiveReadBudget('EPUB cold open', epubColdOpenArchiveReads, 1);
  assertArchiveReadBudget('EPUB warm chapter open', epubWarmChapterArchiveReads, 0);
  assertArchiveReadBudget('EPUB 12 resource reads', epubResourceArchiveReads, 0);
  assertArchiveReadBudget('Manga series open', mangaSeriesOpenArchiveReads, 1);
  assertArchiveReadBudget('Manga first page render', mangaFirstPageRenderArchiveReads, 0);
  assertArchiveReadBudget('Manga cached page read', mangaCachedPageReadArchiveReads, 0);
  collectGarbage();
  const heapAfterMangaBytes = process.memoryUsage().heapUsed;
  const result = {
    archiveReads: {
      epubColdOpen: epubColdOpenArchiveReads,
      epubResourceReads12: epubResourceArchiveReads,
      epubWarmChapterOpen: epubWarmChapterArchiveReads,
      mangaCachedPageRead: mangaCachedPageReadArchiveReads,
      mangaFirstPageRender: mangaFirstPageRenderArchiveReads,
      mangaSeriesOpen: mangaSeriesOpenArchiveReads,
    },
    artifacts: {
      epubBytes: fixtureFiles.epub.fileSize,
      mangaSeriesBytes: fixtureFiles.mangaVolumes.reduce((total, volume) => total + volume.fileSize, 0),
    },
    fixture: readerBaselineFixtureDefinition,
    memoryMiB: {
      epubHeapDelta: toMebibytes(heapAfterEpubBytes - heapBeforeBytes),
      finalHeapDelta: toMebibytes(heapAfterMangaBytes - heapBeforeBytes),
    },
    measurementsMs: {
      epubColdOpen: roundDuration(epubColdOpen.durationMs),
      epubResourceReads12: roundDuration(epubResourceReads.durationMs),
      epubWarmChapterOpen: roundDuration(epubWarmChapterOpen.durationMs),
      mangaCachedPageRead: roundDuration(mangaCachedPageRead.durationMs),
      mangaFirstPageRender: roundDuration(mangaFirstPageRender.durationMs),
      mangaSeriesOpen: roundDuration(mangaSeriesOpen.durationMs),
    },
    nodeVersion: process.version,
  };

  process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
  archiveReadCounter.restore();

  const {database} = await import('../database.js');
  database.close();
} finally {
  process.chdir(originalCwd);
  await fs.promises.rm(tempDirectoryPath, {force: true, recursive: true});
}

async function measure<T>(operation: () => Promise<T>): Promise<TimedResult<T>> {
  const startedAt = performance.now();
  const value = await operation();

  return {
    durationMs: performance.now() - startedAt,
    value,
  };
}

function createBaselineBook(
  createBook: typeof import('../books/bookRepository.js').createBook,
  shelfId: string,
  contentFingerprint: string,
  title: string,
) {
  return createBook({
    author: 'Benchmark',
    contentFingerprint,
    cover: '',
    coverThumbnail: '',
    description: '',
    isbn: '',
    language: 'en',
    publishedAt: '',
    publisher: '',
    serialStartedAt: '',
    serialUpdatedAt: '',
    serialUrl: '',
    shelfId,
    subjects: [],
    title,
  });
}

function assertReaderPayload(
  payload: Awaited<ReturnType<typeof import('../epub/epubReaderService.js').getReaderBook>>,
  expectedChapterCount: number,
) {
  if (!payload || payload.chapters.length !== expectedChapterCount) {
    throw new Error('EPUB baseline payload did not contain the expected chapters.');
  }
}

function roundDuration(value: number) {
  return Math.round(value * 100) / 100;
}

function toMebibytes(value: number) {
  return Math.round((value / 1024 / 1024) * 100) / 100;
}

function collectGarbage() {
  global.gc!();
}

function assertArchiveReadBudget(label: string, actualReads: number, maximumReads: number) {
  if (actualReads > maximumReads) {
    throw new Error(`${label} read ${actualReads} archives; expected at most ${maximumReads}.`);
  }
}

function startArchiveReadCounter() {
  const originalReadFile = fs.promises.readFile;
  const counter = {
    epubReads: 0,
    mangaReads: 0,
  };

  Object.defineProperty(fs.promises, 'readFile', {
    configurable: true,
    value: (filePath: fs.PathLike, ...args: unknown[]) => {
      const normalizedPath = String(filePath).toLowerCase();

      if (normalizedPath.endsWith('.epub')) {
        counter.epubReads += 1;
      } else if (normalizedPath.endsWith('.cbz')) {
        counter.mangaReads += 1;
      }

      return Reflect.apply(originalReadFile, fs.promises, [filePath, ...args]);
    },
  });

  return {
    get epubReads() {
      return counter.epubReads;
    },
    get mangaReads() {
      return counter.mangaReads;
    },
    reset() {
      counter.epubReads = 0;
      counter.mangaReads = 0;
    },
    restore() {
      Object.defineProperty(fs.promises, 'readFile', {
        configurable: true,
        value: originalReadFile,
      });
    },
  };
}
