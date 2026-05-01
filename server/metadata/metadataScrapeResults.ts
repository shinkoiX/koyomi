import type {MetadataScrapeResultRecord} from '../types.js';
import {buildEmptyMetadata} from './metadataRecords.js';

export function getDurationMs(startedAt: bigint) {
  return Number(process.hrtime.bigint() - startedAt) / 1_000_000;
}

export function buildSkippedResult(bookFileId: string, error: string): MetadataScrapeResultRecord {
  return {
    bookFileId,
    bookId: '',
    error,
    previousMetadata: buildEmptyMetadata(),
    status: 'skipped',
  };
}
