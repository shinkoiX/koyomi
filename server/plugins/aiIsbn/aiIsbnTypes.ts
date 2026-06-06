import type {MetadataSourceMatch} from '../pluginContracts.js';
import type {MetadataBookItemRecord} from '../../types.js';

export interface AiIsbnConfigInput {
  apiKey?: string;
  baseUrl: string;
  concurrency: number;
  model: string;
  timeoutMinutes: number;
}

export interface AiIsbnRuntimeConfig {
  apiKey: string;
  baseUrl: string;
  concurrency: number;
  model: string;
  timeoutMs: number;
}

export interface AiIsbnResult {
  author: string;
  confidence: number;
  description: string;
  isbn: string;
  language: string;
  publishedAt: string;
  publisher: string;
  title: string;
}

export type AiMetadataResult = AiIsbnResult;

export type AiMetadataRecord = MetadataBookItemRecord['currentMetadata'];

export interface AiIsbnMatch extends MetadataSourceMatch {}

export class AiIsbnMetadataError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AiIsbnMetadataError';
  }
}
