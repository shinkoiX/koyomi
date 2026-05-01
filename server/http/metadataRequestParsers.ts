import {rakutenBooksPluginId} from '../settings/pluginConfigRepository.js';
import type {
  EditableBookMetadata,
  MetadataScrapeCandidateRecord,
  MetadataScrapeSourceId,
} from '../types.js';

export function parseMetadataScrapeInput(body: unknown):
  | {success: true; data: {sourceId: MetadataScrapeSourceId; bookFileIds: string[]}}
  | {success: false; error: string} {
  if (!isRecord(body)) {
    return {success: false, error: 'Invalid request body.'};
  }

  if (body.sourceId !== 'file-metadata' && body.sourceId !== rakutenBooksPluginId) {
    return {success: false, error: 'Metadata source is invalid.'};
  }

  if (!Array.isArray(body.bookFileIds) || body.bookFileIds.length === 0) {
    return {success: false, error: 'At least one book file is required.'};
  }

  if (body.bookFileIds.some((bookFileId) => typeof bookFileId !== 'string' || bookFileId.trim().length === 0)) {
    return {success: false, error: 'Book file IDs must be non-empty strings.'};
  }

  return {
    success: true,
    data: {
      bookFileIds: [...new Set(body.bookFileIds.map((bookFileId) => bookFileId.trim()))],
      sourceId: body.sourceId,
    },
  };
}

export function parseMetadataCandidateSearchInput(body: unknown):
  | {success: true; data: {author: string; bookFileId: string; isbn: string; sourceId: MetadataScrapeSourceId; title: string}}
  | {success: false; error: string} {
  if (!isRecord(body)) {
    return {success: false, error: 'Invalid request body.'};
  }

  if (body.sourceId !== rakutenBooksPluginId) {
    return {success: false, error: 'Metadata candidate source is invalid.'};
  }

  const bookFileId = typeof body.bookFileId === 'string' ? body.bookFileId.trim() : '';

  if (!bookFileId) {
    return {success: false, error: 'Book file ID is required.'};
  }

  return {
    success: true,
    data: {
      author: parseMetadataTextInput(body.author),
      bookFileId,
      isbn: parseMetadataTextInput(body.isbn),
      sourceId: body.sourceId,
      title: parseMetadataTextInput(body.title),
    },
  };
}

export function parseMetadataCandidateApplyInput(body: unknown):
  | {success: true; data: {candidate: MetadataScrapeCandidateRecord; sourceId: MetadataScrapeSourceId}}
  | {success: false; error: string} {
  if (!isRecord(body)) {
    return {success: false, error: 'Invalid request body.'};
  }

  if (body.sourceId !== rakutenBooksPluginId || !isRecord(body.candidate)) {
    return {success: false, error: 'Metadata candidate is invalid.'};
  }

  const candidate = body.candidate;

  if (candidate.sourceId !== rakutenBooksPluginId || !isRecord(candidate.metadata)) {
    return {success: false, error: 'Metadata candidate is invalid.'};
  }

  return {
    success: true,
    data: {
      candidate: {
        confidence: typeof candidate.confidence === 'number' ? candidate.confidence : 0,
        externalId: parseMetadataTextInput(candidate.externalId),
        externalUrl: parseMetadataTextInput(candidate.externalUrl),
        metadata: {
          author: parseMetadataTextInput(candidate.metadata.author),
          cover: parseMetadataTextInput(candidate.metadata.cover),
          coverThumbnail: parseMetadataTextInput(candidate.metadata.coverThumbnail),
          description: parseMetadataTextInput(candidate.metadata.description),
          isbn: parseMetadataTextInput(candidate.metadata.isbn),
          language: parseMetadataTextInput(candidate.metadata.language),
          publishedAt: parseMetadataTextInput(candidate.metadata.publishedAt),
          publisher: parseMetadataTextInput(candidate.metadata.publisher),
          subjects: Array.isArray(candidate.metadata.subjects)
            ? candidate.metadata.subjects.filter((subject): subject is string => typeof subject === 'string')
            : [],
          title: parseMetadataTextInput(candidate.metadata.title),
        },
        sourceId: candidate.sourceId,
      },
      sourceId: body.sourceId,
    },
  };
}

export function parseEditableBookMetadataInput(body: unknown):
  | {success: true; data: EditableBookMetadata}
  | {success: false; error: string} {
  if (!isRecord(body)) {
    return {success: false, error: 'Invalid request body.'};
  }

  const subjectsValue = body.subjects;

  if (subjectsValue !== undefined && (!Array.isArray(subjectsValue) || subjectsValue.some((subject) => typeof subject !== 'string'))) {
    return {success: false, error: 'Subjects must be an array of strings.'};
  }

  return {
    success: true,
    data: {
      author: parseMetadataTextInput(body.author),
      cover: parseMetadataTextInput(body.cover),
      coverThumbnail: parseMetadataTextInput(body.coverThumbnail),
      description: parseMetadataTextInput(body.description),
      isbn: parseMetadataTextInput(body.isbn),
      language: parseMetadataTextInput(body.language),
      publishedAt: parseMetadataTextInput(body.publishedAt),
      publisher: parseMetadataTextInput(body.publisher),
      subjects: Array.isArray(subjectsValue) ? subjectsValue : [],
      title: parseMetadataTextInput(body.title),
    },
  };
}

function parseMetadataTextInput(value: unknown) {
  return typeof value === 'string' ? value : '';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
