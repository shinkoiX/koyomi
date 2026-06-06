import {randomUUID} from 'node:crypto';

import {database} from '../database.js';
import type {
  MetadataBookItemRecord,
  MetadataScrapeJobItemRecord,
  MetadataScrapeJobItemStatus,
  MetadataScrapeJobRecord,
  MetadataScrapeJobStatus,
  MetadataScrapeJobSummaryRecord,
  MetadataScrapeResultRecord,
  MetadataScrapeSourceId,
} from '../types.js';

const retentionDays = 30;

interface MetadataScrapeJobRow {
  id: string;
  source_id: string;
  status: MetadataScrapeJobStatus;
  total_count: number;
  completed_count: number;
  applied_count: number;
  error_count: number;
  skipped_count: number;
  created_at: string;
  updated_at: string;
  completed_at: string;
  expires_at: string;
}

interface MetadataScrapeJobItemRow {
  id: string;
  job_id: string;
  book_file_id: string;
  book_id: string;
  file_name: string;
  status: MetadataScrapeJobItemStatus;
  error: string;
  previous_metadata_json: string;
  scraped_metadata_json: string | null;
  created_at: string;
  updated_at: string;
  completed_at: string;
}

export function createMetadataScrapeJob(input: {
  items: Array<{
    bookFileId: string;
    bookId: string;
    fileName: string;
    previousMetadata: MetadataBookItemRecord['currentMetadata'];
  }>;
  sourceId: MetadataScrapeSourceId;
}) {
  deleteExpiredCompletedMetadataScrapeJobs();

  const now = new Date().toISOString();
  const jobId = randomUUID();
  const expiresAt = new Date(Date.now() + retentionDays * 24 * 60 * 60 * 1000).toISOString();

  database.transaction(() => {
    database
      .prepare(`
        INSERT INTO metadata_scrape_jobs (
          id, source_id, status, total_count, completed_count, applied_count, error_count,
          skipped_count, created_at, updated_at, completed_at, expires_at
        )
        VALUES (@id, @source_id, 'pending', @total_count, 0, 0, 0, 0, @created_at, @updated_at, '', @expires_at)
      `)
      .run({
        created_at: now,
        expires_at: expiresAt,
        id: jobId,
        source_id: input.sourceId,
        total_count: input.items.length,
        updated_at: now,
      });

    const insertItem = database.prepare(`
      INSERT INTO metadata_scrape_job_items (
        id, job_id, book_file_id, book_id, file_name, status, error, previous_metadata_json,
        scraped_metadata_json, created_at, updated_at, completed_at
      )
      VALUES (
        @id, @job_id, @book_file_id, @book_id, @file_name, 'pending', '',
        @previous_metadata_json, NULL, @created_at, @updated_at, ''
      )
    `);

    for (const item of input.items) {
      insertItem.run({
        book_file_id: item.bookFileId,
        book_id: item.bookId,
        created_at: now,
        file_name: item.fileName,
        id: randomUUID(),
        job_id: jobId,
        previous_metadata_json: JSON.stringify(item.previousMetadata),
        updated_at: now,
      });
    }
  })();

  return getMetadataScrapeJob(jobId)!;
}

export function listMetadataScrapeJobs(): MetadataScrapeJobSummaryRecord[] {
  deleteExpiredCompletedMetadataScrapeJobs();

  return (
    database
      .prepare(`
        SELECT *
        FROM metadata_scrape_jobs
        ORDER BY created_at DESC
        LIMIT 20
      `)
      .all() as MetadataScrapeJobRow[]
  ).map(toJobSummaryRecord);
}

export function getMetadataScrapeJob(jobId: string): MetadataScrapeJobRecord | null {
  const row = database
    .prepare('SELECT * FROM metadata_scrape_jobs WHERE id = ?')
    .get(jobId) as MetadataScrapeJobRow | undefined;

  if (!row) {
    return null;
  }

  const itemRows = database
    .prepare(`
      SELECT *
      FROM metadata_scrape_job_items
      WHERE job_id = ?
      ORDER BY created_at ASC
    `)
    .all(jobId) as MetadataScrapeJobItemRow[];

  return {
    ...toJobSummaryRecord(row),
    items: itemRows.map(toJobItemRecord),
  };
}

export function listRunnableMetadataScrapeJobs() {
  return (
    database
      .prepare(`
        SELECT *
        FROM metadata_scrape_jobs
        WHERE status IN ('pending', 'running')
        ORDER BY created_at ASC
      `)
      .all() as MetadataScrapeJobRow[]
  ).map(toJobSummaryRecord);
}

export function listMetadataScrapeJobItems(jobId: string) {
  return (
    database
      .prepare(`
        SELECT *
        FROM metadata_scrape_job_items
        WHERE job_id = ?
        ORDER BY created_at ASC
      `)
      .all(jobId) as MetadataScrapeJobItemRow[]
  ).map(toJobItemRecord);
}

export function markMetadataScrapeJobRunning(jobId: string) {
  const now = new Date().toISOString();

  database
    .prepare(`
      UPDATE metadata_scrape_jobs
      SET status = 'running', updated_at = @updated_at
      WHERE id = @id AND status = 'pending'
    `)
    .run({id: jobId, updated_at: now});
}

export function markMetadataScrapeJobItemRunning(itemId: string) {
  const now = new Date().toISOString();

  database
    .prepare(`
      UPDATE metadata_scrape_job_items
      SET status = 'running', updated_at = @updated_at
      WHERE id = @id
    `)
    .run({id: itemId, updated_at: now});
}

export function completeMetadataScrapeJobItem(itemId: string, result: MetadataScrapeResultRecord) {
  const now = new Date().toISOString();

  database.transaction(() => {
    database
      .prepare(`
        UPDATE metadata_scrape_job_items
        SET
          status = @status,
          error = @error,
          previous_metadata_json = @previous_metadata_json,
          scraped_metadata_json = @scraped_metadata_json,
          updated_at = @updated_at,
          completed_at = @completed_at
        WHERE id = @id
      `)
      .run({
        completed_at: now,
        error: result.error ?? '',
        id: itemId,
        previous_metadata_json: JSON.stringify(result.previousMetadata),
        scraped_metadata_json: result.scrapedMetadata ? JSON.stringify(result.scrapedMetadata) : null,
        status: result.status,
        updated_at: now,
      });

    refreshMetadataScrapeJobCounts(itemId, now);
  })();
}

function refreshMetadataScrapeJobCounts(itemId: string, now: string) {
  const item = database
    .prepare('SELECT job_id FROM metadata_scrape_job_items WHERE id = ?')
    .get(itemId) as {job_id: string} | undefined;

  if (!item) {
    return;
  }

  const counts = database
    .prepare(`
      SELECT
        COUNT(*) AS total_count,
        SUM(CASE WHEN status IN ('applied', 'error', 'skipped') THEN 1 ELSE 0 END) AS completed_count,
        SUM(CASE WHEN status = 'applied' THEN 1 ELSE 0 END) AS applied_count,
        SUM(CASE WHEN status = 'error' THEN 1 ELSE 0 END) AS error_count,
        SUM(CASE WHEN status = 'skipped' THEN 1 ELSE 0 END) AS skipped_count
      FROM metadata_scrape_job_items
      WHERE job_id = ?
    `)
    .get(item.job_id) as {
      applied_count: number | null;
      completed_count: number | null;
      error_count: number | null;
      skipped_count: number | null;
      total_count: number;
    };
  const completedCount = counts.completed_count ?? 0;
  const isCompleted = completedCount === counts.total_count;
  const completedAt = isCompleted ? now : '';
  const expiresAt = isCompleted
    ? new Date(Date.now() + retentionDays * 24 * 60 * 60 * 1000).toISOString()
    : '';

  database
    .prepare(`
      UPDATE metadata_scrape_jobs
      SET
        status = @status,
        total_count = @total_count,
        completed_count = @completed_count,
        applied_count = @applied_count,
        error_count = @error_count,
        skipped_count = @skipped_count,
        updated_at = @updated_at,
        completed_at = @completed_at,
        expires_at = CASE WHEN @expires_at = '' THEN expires_at ELSE @expires_at END
      WHERE id = @id
    `)
    .run({
      applied_count: counts.applied_count ?? 0,
      completed_at: completedAt,
      completed_count: completedCount,
      error_count: counts.error_count ?? 0,
      expires_at: expiresAt,
      id: item.job_id,
      skipped_count: counts.skipped_count ?? 0,
      status: isCompleted ? 'completed' : 'running',
      total_count: counts.total_count,
      updated_at: now,
    });
}

export function deleteExpiredCompletedMetadataScrapeJobs() {
  database
    .prepare(`
      DELETE FROM metadata_scrape_jobs
      WHERE status = 'completed'
        AND expires_at != ''
        AND expires_at < ?
    `)
    .run(new Date().toISOString());
}

function toJobSummaryRecord(row: MetadataScrapeJobRow): MetadataScrapeJobSummaryRecord {
  return {
    appliedCount: row.applied_count,
    completedAt: row.completed_at,
    completedCount: row.completed_count,
    createdAt: row.created_at,
    errorCount: row.error_count,
    expiresAt: row.expires_at,
    id: row.id,
    skippedCount: row.skipped_count,
    sourceId: row.source_id,
    status: row.status,
    totalCount: row.total_count,
    updatedAt: row.updated_at,
  };
}

function toJobItemRecord(row: MetadataScrapeJobItemRow): MetadataScrapeJobItemRecord {
  return {
    bookFileId: row.book_file_id,
    bookId: row.book_id,
    completedAt: row.completed_at,
    createdAt: row.created_at,
    error: row.error,
    fileName: row.file_name,
    id: row.id,
    jobId: row.job_id,
    previousMetadata: JSON.parse(row.previous_metadata_json) as MetadataBookItemRecord['currentMetadata'],
    scrapedMetadata: row.scraped_metadata_json
      ? JSON.parse(row.scraped_metadata_json) as MetadataBookItemRecord['currentMetadata']
      : null,
    status: row.status,
    updatedAt: row.updated_at,
  };
}
