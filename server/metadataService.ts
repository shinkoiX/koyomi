import path from 'node:path';

import {
  listBookFilesByShelfId,
} from './books/bookFileRepository.js';
import {
  getCatalogBookById,
} from './books/catalogBookRepository.js';
import {
  updateBookFromScan,
} from './books/bookRepository.js';
import {getPluginSettings} from './settings/pluginSettingsRepository.js';
import {
  getEnabledMetadataSourcePlugin,
  listEnabledMetadataSourcePlugins,
} from './pluginRegistry.js';
import {listShelves} from './library/shelfRepository.js';
import {createLogger} from './logger.js';
import {createNotificationRecord} from './notificationService.js';
import {
  normalizeEditableMetadata,
  toMetadataRecord,
} from './metadata/metadataRecords.js';
import {
  getMetadataBookContext,
  MetadataBookNotFoundError,
  toMetadataBookItemRecord,
} from './metadata/metadataBookContext.js';
import {upsertBookMetadataIdentity} from './metadata/bookMetadataIdentityRepository.js';
import {scrapeFileMetadata, scrapePluginMetadata} from './metadata/metadataScrapeOperations.js';
import {getDurationMs} from './metadata/metadataScrapeResults.js';
import {
  completeMetadataScrapeJobItem,
  createMetadataScrapeJob as createStoredMetadataScrapeJob,
  getMetadataScrapeJob,
  listMetadataScrapeJobItems,
  listMetadataScrapeJobs,
  listRunnableMetadataScrapeJobs,
  markMetadataScrapeJobItemRunning,
  markMetadataScrapeJobRunning,
} from './metadata/metadataScrapeJobRepository.js';
import {createMetadataScrapeNotificationInput} from './notifications/notificationFormatters.js';
import type {
  EditableBookMetadata,
  MetadataScrapeJobCreatedRecord,
  MetadataScrapeJobRecord,
  MetadataScrapeJobSummaryRecord,
  MetadataBookItemRecord,
  MetadataScrapeCandidateRecord,
  MetadataScrapeSourceRecord,
  MetadataScrapeSourceId,
} from './types.js';

const metadataServiceLogger = createLogger({component: 'metadataService'});
const fileMetadataSourceId = 'file-metadata';
const runningJobIds = new Set<string>();

export {MetadataBookNotFoundError} from './metadata/metadataBookContext.js';

export function listMetadataScrapeSources(): MetadataScrapeSourceRecord[] {
  const pluginSettings = getPluginSettings();

  return [
    {id: fileMetadataSourceId, name: 'File metadata', supportsCandidates: false},
    ...listEnabledMetadataSourcePlugins(pluginSettings).flatMap((plugin) => {
      const source = plugin.metadataSource;

      return source
        ? [{
            id: source.id,
            name: source.name,
            supportsCandidates: typeof source.searchCandidates === 'function',
          }]
        : [];
    }),
  ];
}

export function listMetadataBooks(): MetadataBookItemRecord[] {
  return listShelves().flatMap((shelf) => {
    return listBookFilesByShelfId(shelf.id)
      .filter((bookFile) => !bookFile.isMissing)
      .flatMap((bookFile) => {
        const book = getCatalogBookById(bookFile.bookId);

        if (!book) {
          return [];
        }

        return [toMetadataBookItemRecord({book, bookFile, shelf})];
      });
  });
}

export function listMetadataJobs(): MetadataScrapeJobSummaryRecord[] {
  return listMetadataScrapeJobs();
}

export function getMetadataJob(jobId: string): MetadataScrapeJobRecord | null {
  return getMetadataScrapeJob(jobId);
}

export function createMetadataScrapeJob(input: {
  bookFileIds: string[];
  sourceId: MetadataScrapeSourceId;
}): MetadataScrapeJobCreatedRecord {
  if (!listMetadataScrapeSources().some((source) => source.id === input.sourceId)) {
    throw new UnsupportedMetadataScrapeSourceError(input.sourceId);
  }

  const items = input.bookFileIds.map((bookFileId) => {
    const {book, bookFile, previousMetadata} = getMetadataBookContext(bookFileId);

    return {
      bookFileId,
      bookId: book.id,
      fileName: bookFile.fileName,
      previousMetadata,
    };
  });
  const job = createStoredMetadataScrapeJob({
    items,
    sourceId: input.sourceId,
  });

  metadataServiceLogger.info(
    {
      bookFileCount: items.length,
      jobId: job.id,
      sourceId: input.sourceId,
    },
    'Created metadata scrape job',
  );

  startMetadataScrapeJob(job.id);

  return {job};
}

export function resumeMetadataScrapeJobs() {
  for (const job of listRunnableMetadataScrapeJobs()) {
    startMetadataScrapeJob(job.id);
  }
}

export function updateMetadataBook(bookFileId: string, metadata: EditableBookMetadata): MetadataBookItemRecord {
  const {book, bookFile, shelf} = getMetadataBookContext(bookFileId);

  updateBookFromScan(book.id, {
    ...normalizeEditableMetadata(metadata),
    subjects: book.subjects ?? [],
  });

  const updatedBook = getCatalogBookById(book.id);

  if (!updatedBook) {
    throw new MetadataBookNotFoundError();
  }

  return toMetadataBookItemRecord({book: updatedBook, bookFile, shelf});
}

export async function searchMetadataScrapeCandidates(input: {
  author: string;
  bookFileId: string;
  isbn: string;
  sourceId: MetadataScrapeSourceId;
  title: string;
}): Promise<MetadataScrapeCandidateRecord[]> {
  const source = getMetadataSourcePluginOrThrow(input.sourceId);

  const {book, bookFile, previousMetadata, shelf} = getMetadataBookContext(input.bookFileId);
  const searchCandidates = source.searchCandidates;

  if (!searchCandidates) {
    throw new UnsupportedMetadataScrapeSourceError(input.sourceId);
  }

  const candidates = await searchCandidates({
    author: input.author,
    book,
    bookFile,
    fallbackTitle: path.parse(bookFile.fileName).name,
    isbn: input.isbn,
    previousMetadata,
    shelf,
    title: input.title,
  });

  metadataServiceLogger.info(
    {
      bookFileId: bookFile.id,
      bookId: book.id,
      candidateCount: candidates.length,
      sourceId: source.id,
    },
    'Found metadata scrape candidates',
  );

  return candidates.map((candidate) => ({
    ...candidate,
    sourceId: source.id,
  }));
}

export function applyMetadataScrapeCandidate(input: {
  bookFileId: string;
  candidate: MetadataScrapeCandidateRecord;
  sourceId: MetadataScrapeSourceId;
}): MetadataBookItemRecord {
  const source = getMetadataSourcePluginOrThrow(input.sourceId);

  if (!source.searchCandidates || input.candidate.sourceId !== source.id) {
    throw new UnsupportedMetadataScrapeSourceError(input.sourceId);
  }

  const {book, bookFile, previousMetadata, shelf} = getMetadataBookContext(input.bookFileId);
  const metadata = normalizeEditableMetadata(
    source.prepareCandidateMetadata
      ? source.prepareCandidateMetadata({candidate: input.candidate, previousMetadata})
      : input.candidate.metadata,
  );

  updateBookFromScan(book.id, {
    ...metadata,
    subjects: book.subjects ?? [],
  });
  upsertBookMetadataIdentity({
    bookId: book.id,
    confidence: input.candidate.confidence,
    externalId: input.candidate.externalId,
    externalUrl: input.candidate.externalUrl,
    isbn: metadata.isbn,
    matchedAuthor: metadata.author,
    matchedTitle: metadata.title,
    sourceId: source.id,
  });

  metadataServiceLogger.info(
    {
      bookFileId: bookFile.id,
      bookId: book.id,
      confidence: input.candidate.confidence,
      externalId: input.candidate.externalId,
      isbn: metadata.isbn,
      sourceId: source.id,
      title: metadata.title,
    },
    'Applied selected metadata scrape candidate',
  );

  const updatedBook = getCatalogBookById(book.id);

  if (!updatedBook) {
    throw new MetadataBookNotFoundError();
  }

  return toMetadataBookItemRecord({book: updatedBook, bookFile, shelf});
}

export class UnsupportedMetadataScrapeSourceError extends Error {
  constructor(sourceId: string) {
    super(`Metadata source is not supported: ${sourceId}`);
    this.name = 'UnsupportedMetadataScrapeSourceError';
  }
}

function getMetadataSourcePluginOrThrow(sourceId: MetadataScrapeSourceId) {
  const source = getEnabledMetadataSourcePlugin(sourceId, getPluginSettings());

  if (!source) {
    throw new UnsupportedMetadataScrapeSourceError(sourceId);
  }

  return source;
}

function startMetadataScrapeJob(jobId: string) {
  if (runningJobIds.has(jobId)) {
    return;
  }

  runningJobIds.add(jobId);

  setTimeout(() => {
    void runMetadataScrapeJob(jobId).finally(() => {
      runningJobIds.delete(jobId);
    });
  }, 0);
}

async function runMetadataScrapeJob(jobId: string) {
  const job = getMetadataScrapeJob(jobId);

  if (!job) {
    return;
  }

  const startedAt = process.hrtime.bigint();
  markMetadataScrapeJobRunning(jobId);
  const pluginSource = job.sourceId === fileMetadataSourceId
    ? null
    : getMetadataSourcePluginOrThrow(job.sourceId);
  const concurrency = pluginSource ? pluginSource.getScrapeConcurrency?.() ?? 1 : 1;
  const runnableItems = listMetadataScrapeJobItems(jobId)
    .filter((item) => item.status === 'pending' || item.status === 'running');

  metadataServiceLogger.info(
    {
      concurrency,
      jobId,
      runnableCount: runnableItems.length,
      sourceId: job.sourceId,
      totalCount: job.totalCount,
    },
    'Started metadata scrape job',
  );

  await mapWithConcurrency(runnableItems, concurrency, async (item) => {
    markMetadataScrapeJobItemRunning(item.id);

    const result = pluginSource
      ? await scrapePluginMetadata(item.bookFileId, pluginSource)
      : await scrapeFileMetadata(item.bookFileId);

    completeMetadataScrapeJobItem(item.id, result);
  });

  const completedJob = getMetadataScrapeJob(jobId);

  if (completedJob) {
    if (completedJob.status === 'completed') {
      createNotificationRecord(createMetadataScrapeNotificationInput(completedJob));
    }

    metadataServiceLogger.info(
      {
        appliedCount: completedJob.appliedCount,
        completedCount: completedJob.completedCount,
        durationMs: getDurationMs(startedAt),
        errorCount: completedJob.errorCount,
        jobId,
        skippedCount: completedJob.skippedCount,
        sourceId: completedJob.sourceId,
        status: completedJob.status,
        totalCount: completedJob.totalCount,
      },
      'Finished metadata scrape job',
    );
  }
}

resumeMetadataScrapeJobs();

async function mapWithConcurrency<TInput, TOutput>(
  items: TInput[],
  concurrency: number,
  worker: (item: TInput) => Promise<TOutput>,
) {
  const results = new Array<TOutput>(items.length);
  let nextIndex = 0;
  const workerCount = Math.max(1, Math.min(Math.floor(concurrency), items.length));

  await Promise.all(Array.from({length: workerCount}, async () => {
    while (nextIndex < items.length) {
      const currentIndex = nextIndex;
      nextIndex += 1;
      results[currentIndex] = await worker(items[currentIndex]);
    }
  }));

  return results;
}
