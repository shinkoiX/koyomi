import type {ShelfBookType} from './shelfTypes.js';

export type MetadataScrapeSourceId = string;

export interface MetadataScrapeSourceRecord {
  id: MetadataScrapeSourceId;
  name: string;
  supportsCandidates: boolean;
}

export interface MetadataBookItemRecord {
  bookFileId: string;
  bookId: string;
  shelfId: string;
  shelfBookType: ShelfBookType;
  shelfName: string;
  seriesName: string;
  companionFields?: string[];
  fileName: string;
  storedPath: string;
  currentMetadata: {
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
  };
}

export interface MetadataScrapeResultRecord {
  bookFileId: string;
  bookId: string;
  status: 'applied' | 'error' | 'skipped';
  error?: string;
  previousMetadata: MetadataBookItemRecord['currentMetadata'];
  scrapedMetadata?: MetadataBookItemRecord['currentMetadata'];
}

export type MetadataScrapeJobStatus = 'pending' | 'running' | 'completed';
export type MetadataScrapeJobItemStatus = 'pending' | 'running' | 'applied' | 'error' | 'skipped';

export interface MetadataScrapeJobItemRecord {
  id: string;
  jobId: string;
  bookFileId: string;
  bookId: string;
  fileName: string;
  status: MetadataScrapeJobItemStatus;
  error: string;
  previousMetadata: MetadataBookItemRecord['currentMetadata'];
  scrapedMetadata: MetadataBookItemRecord['currentMetadata'] | null;
  createdAt: string;
  updatedAt: string;
  completedAt: string;
}

export interface MetadataScrapeJobRecord {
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
  items: MetadataScrapeJobItemRecord[];
}

export interface MetadataScrapeJobSummaryRecord {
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

export interface MetadataScrapeJobCreatedRecord {
  job: MetadataScrapeJobRecord;
}

export type EditableBookMetadata = MetadataBookItemRecord['currentMetadata'];

export interface MetadataScrapeCandidateRecord {
  confidence: number;
  externalId: string;
  externalUrl: string;
  metadata: MetadataBookItemRecord['currentMetadata'];
  sourceId: MetadataScrapeSourceId;
}
