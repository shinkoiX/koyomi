import {createLogger} from '../logger.js';
import {createNotificationRecord} from '../notificationService.js';
import {createMetadataScrapeNotificationInput} from '../notifications/notificationFormatters.js';
import type {
  MetadataScrapeJobCreatedRecord,
  MetadataScrapeJobRecord,
  MetadataScrapeJobSummaryRecord,
  MetadataScrapeSourceId,
} from '../types.js';
import {getMetadataBookContext} from './metadataBookContext.js';
import {scrapeFileMetadata, scrapePluginMetadata} from './metadataScrapeOperations.js';
import {
  completeMetadataScrapeJobItem,
  createMetadataScrapeJob as createStoredMetadataScrapeJob,
  getMetadataScrapeJob,
  listMetadataScrapeJobItems,
  listMetadataScrapeJobs,
  listRunnableMetadataScrapeJobs,
  markMetadataScrapeJobItemRunning,
  markMetadataScrapeJobRunning,
} from './metadataScrapeJobRepository.js';
import {getDurationMs} from './metadataScrapeResults.js';
import {
  fileMetadataSourceId,
  getMetadataSourcePluginOrThrow,
  listMetadataScrapeSources,
  UnsupportedMetadataScrapeSourceError,
} from './metadataSourceService.js';

const metadataJobLogger = createLogger({component: 'metadataService'});
const runningJobIds = new Set<string>();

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

    return {bookFileId, bookId: book.id, fileName: bookFile.fileName, previousMetadata};
  });
  const job = createStoredMetadataScrapeJob({items, sourceId: input.sourceId});

  metadataJobLogger.info(
    {bookFileCount: items.length, jobId: job.id, sourceId: input.sourceId},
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

function startMetadataScrapeJob(jobId: string) {
  if (runningJobIds.has(jobId)) {
    return;
  }

  runningJobIds.add(jobId);
  setTimeout(() => {
    void runMetadataScrapeJob(jobId).finally(() => runningJobIds.delete(jobId));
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

  metadataJobLogger.info(
    {concurrency, jobId, runnableCount: runnableItems.length, sourceId: job.sourceId, totalCount: job.totalCount},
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

  if (!completedJob) {
    return;
  }

  if (completedJob.status === 'completed') {
    createNotificationRecord(createMetadataScrapeNotificationInput(completedJob));
  }

  metadataJobLogger.info(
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
