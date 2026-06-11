import type {
  MetadataBookItem,
  MetadataBooksPayload,
  MetadataCandidateSearchPayload,
  MetadataCandidateSearchRequest,
  MetadataScrapeCandidate,
  MetadataScrapeJobPayload,
  MetadataScrapeJobsPayload,
  MetadataScrapeSourceId,
  UpdateBookMetadataRequest,
} from '@/features/library/models/types';
import {apiRequest} from '@/services/http/apiClient';

export interface MetadataGateway {
  applyMetadataCandidate(
    bookFileId: string,
    input: {candidate: MetadataScrapeCandidate; sourceId: MetadataScrapeSourceId},
  ): Promise<MetadataBookItem>;
  getMetadataBooks(): Promise<MetadataBooksPayload>;
  getMetadataJob(jobId: string): Promise<MetadataScrapeJobPayload>;
  getMetadataJobs(): Promise<MetadataScrapeJobsPayload>;
  scrapeMetadata(input: {sourceId: MetadataScrapeSourceId; bookFileIds: string[]}): Promise<MetadataScrapeJobPayload>;
  searchMetadataCandidates(input: MetadataCandidateSearchRequest): Promise<MetadataCandidateSearchPayload>;
  updateMetadataBook(bookFileId: string, input: UpdateBookMetadataRequest): Promise<MetadataBookItem>;
}

export const metadataGateway: MetadataGateway = {
  async applyMetadataCandidate(bookFileId, input) {
    return apiRequest<MetadataBookItem>(`/api/metadata/books/${bookFileId}/apply-candidate`, {
      body: JSON.stringify(input),
      method: 'POST',
    });
  },

  async getMetadataBooks() {
    return apiRequest<MetadataBooksPayload>('/api/metadata/books');
  },

  async getMetadataJob(jobId) {
    return apiRequest<MetadataScrapeJobPayload>(`/api/metadata/jobs/${jobId}`);
  },

  async getMetadataJobs() {
    return apiRequest<MetadataScrapeJobsPayload>('/api/metadata/jobs');
  },

  async scrapeMetadata(input) {
    return apiRequest<MetadataScrapeJobPayload>('/api/metadata/scrape', {
      body: JSON.stringify(input),
      method: 'POST',
    });
  },

  async searchMetadataCandidates(input) {
    return apiRequest<MetadataCandidateSearchPayload>('/api/metadata/candidates', {
      body: JSON.stringify(input),
      method: 'POST',
    });
  },

  async updateMetadataBook(bookFileId, input) {
    return apiRequest<MetadataBookItem>(`/api/metadata/books/${bookFileId}`, {
      body: JSON.stringify(input),
      method: 'PUT',
    });
  },
};
