import type {ShelfBookType} from './shelfTypes';

export type MetadataScrapeSourceId = string;

export interface BookMetadataSnapshot {
  title: string;
  author: string;
  cover: string;
  coverThumbnail: string;
  description: string;
  publisher: string;
  language: string;
  publishedAt: string;
  isbn: string;
  serialUrl: string;
  serialStartedAt: string;
  serialUpdatedAt: string;
}

export interface MetadataScrapeSource {
  id: MetadataScrapeSourceId;
  name: string;
  supportsCandidates: boolean;
}

export interface MetadataBookItem {
  bookFileId: string;
  bookId: string;
  shelfId: string;
  shelfBookType: ShelfBookType;
  shelfName: string;
  seriesName: string;
  companionFields?: string[];
  fileName: string;
  storedPath: string;
  currentMetadata: BookMetadataSnapshot;
}

export type UpdateBookMetadataRequest = BookMetadataSnapshot;

export interface MetadataBooksPayload {
  books: MetadataBookItem[];
  sources: MetadataScrapeSource[];
}

export interface MetadataScrapeResult {
  bookFileId: string;
  bookId: string;
  status: 'applied' | 'error' | 'skipped';
  error?: string;
  previousMetadata: BookMetadataSnapshot;
  scrapedMetadata?: BookMetadataSnapshot;
}

export type MetadataScrapeJobStatus = 'pending' | 'running' | 'completed';
export type MetadataScrapeJobItemStatus = 'pending' | 'running' | 'applied' | 'error' | 'skipped';

export interface MetadataScrapeJobItem {
  id: string;
  jobId: string;
  bookFileId: string;
  bookId: string;
  fileName: string;
  status: MetadataScrapeJobItemStatus;
  error: string;
  previousMetadata: BookMetadataSnapshot;
  scrapedMetadata: BookMetadataSnapshot | null;
  createdAt: string;
  updatedAt: string;
  completedAt: string;
}

export interface MetadataScrapeJob {
  id: string;
  sourceId: MetadataScrapeSourceId;
  status: MetadataScrapeJobStatus;
  totalCount: number;
  completedCount: number;
  appliedCount: number;
  errorCount: number;
  skippedCount: number;
  createdAt: string;
  updatedAt: string;
  completedAt: string;
  expiresAt: string;
  items: MetadataScrapeJobItem[];
}

export interface MetadataScrapeJobSummary {
  id: string;
  sourceId: MetadataScrapeSourceId;
  status: MetadataScrapeJobStatus;
  totalCount: number;
  completedCount: number;
  appliedCount: number;
  errorCount: number;
  skippedCount: number;
  createdAt: string;
  updatedAt: string;
  completedAt: string;
  expiresAt: string;
}

export interface MetadataScrapeJobPayload {
  job: MetadataScrapeJob;
}

export interface MetadataScrapeJobsPayload {
  jobs: MetadataScrapeJobSummary[];
}

export interface MetadataScrapeCandidate {
  confidence: number;
  externalId: string;
  externalUrl: string;
  metadata: BookMetadataSnapshot;
  sourceId: MetadataScrapeSourceId;
}

export interface MetadataCandidateSearchRequest {
  author: string;
  bookFileId: string;
  isbn: string;
  sourceId: MetadataScrapeSourceId;
  title: string;
}

export interface MetadataCandidateSearchPayload {
  candidates: MetadataScrapeCandidate[];
}
