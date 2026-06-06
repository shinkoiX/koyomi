import type {MetadataBookItemRecord} from '../../types.js';

export interface RakutenBooksConfig {
  accessKey: string;
  applicationId: string;
}

export interface RakutenBooksMatch {
  confidence: number;
  externalId: string;
  externalUrl: string;
  metadata: MetadataBookItemRecord['currentMetadata'];
}

export interface RakutenBooksSearchInput {
  author?: string;
  currentMetadata: MetadataBookItemRecord['currentMetadata'];
  fallbackTitle: string;
  isbn?: string;
  title?: string;
}

export interface RakutenBookItem {
  author?: string;
  isbn?: string;
  itemCaption?: string;
  itemUrl?: string;
  publisherName?: string;
  salesDate?: string;
  title?: string;
}

export interface RakutenBookSearchResponse {
  Items?: RakutenBookItem[];
}

export interface RakutenSearchAttempt {
  author: string;
  isbn: string;
  title: string;
}

export class RakutenBooksMetadataError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RakutenBooksMetadataError';
  }
}
