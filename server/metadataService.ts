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
import {listShelves} from './library/shelfRepository.js';
import {createLogger} from './logger.js';
import {
  normalizeEditableMetadata,
  preserveFileMetadataFields,
  toMetadataRecord,
} from './metadata/metadataRecords.js';
import {
  getMetadataBookContext,
  MetadataBookNotFoundError,
  toMetadataBookItemRecord,
} from './metadata/metadataBookContext.js';
import {upsertBookMetadataIdentity} from './metadata/bookMetadataIdentityRepository.js';
import {getDurationMs} from './metadata/metadataScrapeResults.js';
import {scrapeFileMetadata, scrapeRakutenMetadata} from './metadata/metadataScrapeOperations.js';
import {getRakutenBooksConfigStatus, rakutenBooksPluginId} from './settings/pluginConfigRepository.js';
import {
  getRakutenBooksSourceId,
  searchRakutenBooksCandidates,
} from './metadata/rakutenBooksMetadataSource.js';
import type {
  EditableBookMetadata,
  MetadataBookItemRecord,
  MetadataScrapeCandidateRecord,
  MetadataScrapeResultRecord,
  MetadataScrapeSourceId,
} from './types.js';

const metadataServiceLogger = createLogger({component: 'metadataService'});

export {MetadataBookNotFoundError} from './metadata/metadataBookContext.js';

export function listMetadataScrapeSources(): Array<{id: MetadataScrapeSourceId; name: string}> {
  const sources: Array<{id: MetadataScrapeSourceId; name: string}> = [
    {id: 'file-metadata', name: 'File metadata'},
  ];
  const pluginSettings = getPluginSettings();

  if (
    pluginSettings.enabledPluginIds.includes(rakutenBooksPluginId)
    && getRakutenBooksConfigStatus().configured
  ) {
    sources.push({id: rakutenBooksPluginId, name: 'Rakuten Books'});
  }

  return sources;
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

export async function scrapeMetadata(input: {
  bookFileIds: string[];
  sourceId: MetadataScrapeSourceId;
}): Promise<MetadataScrapeResultRecord[]> {
  if (!listMetadataScrapeSources().some((source) => source.id === input.sourceId)) {
    throw new UnsupportedMetadataScrapeSourceError(input.sourceId);
  }

  const results: MetadataScrapeResultRecord[] = [];
  const startedAt = process.hrtime.bigint();

  metadataServiceLogger.info(
    {
      bookFileCount: input.bookFileIds.length,
      sourceId: input.sourceId,
    },
    'Started metadata scrape batch',
  );

  for (const bookFileId of input.bookFileIds) {
    results.push(input.sourceId === rakutenBooksPluginId
      ? await scrapeRakutenMetadata(bookFileId)
      : await scrapeFileMetadata(bookFileId));
  }

  metadataServiceLogger.info(
    {
      appliedCount: results.filter((result) => result.status === 'applied').length,
      durationMs: getDurationMs(startedAt),
      errorCount: results.filter((result) => result.status === 'error').length,
      skippedCount: results.filter((result) => result.status === 'skipped').length,
      sourceId: input.sourceId,
    },
    'Finished metadata scrape batch',
  );

  return results;
}

export function updateMetadataBook(bookFileId: string, metadata: EditableBookMetadata): MetadataBookItemRecord {
  const {book, bookFile, shelf} = getMetadataBookContext(bookFileId);

  updateBookFromScan(book.id, normalizeEditableMetadata(metadata));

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
  if (input.sourceId === 'file-metadata') {
    throw new UnsupportedMetadataScrapeSourceError(input.sourceId);
  }

  if (!listMetadataScrapeSources().some((source) => source.id === input.sourceId)) {
    throw new UnsupportedMetadataScrapeSourceError(input.sourceId);
  }

  const {book, bookFile, previousMetadata} = getMetadataBookContext(input.bookFileId);
  const candidates = await searchRakutenBooksCandidates({
    author: input.author,
    currentMetadata: previousMetadata,
    fallbackTitle: path.parse(bookFile.fileName).name,
    isbn: input.isbn,
    title: input.title,
  });

  metadataServiceLogger.info(
    {
      bookFileId: bookFile.id,
      bookId: book.id,
      candidateCount: candidates.length,
      sourceId: getRakutenBooksSourceId(),
    },
    'Found metadata scrape candidates',
  );

  return candidates.map((candidate) => ({
    ...candidate,
    metadata: preserveFileMetadataFields(candidate.metadata, previousMetadata),
    sourceId: getRakutenBooksSourceId() as MetadataScrapeSourceId,
  }));
}

export function applyMetadataScrapeCandidate(input: {
  bookFileId: string;
  candidate: MetadataScrapeCandidateRecord;
  sourceId: MetadataScrapeSourceId;
}): MetadataBookItemRecord {
  if (input.sourceId !== rakutenBooksPluginId || input.candidate.sourceId !== rakutenBooksPluginId) {
    throw new UnsupportedMetadataScrapeSourceError(input.sourceId);
  }

  const {book, bookFile, previousMetadata, shelf} = getMetadataBookContext(input.bookFileId);
  const metadata = normalizeEditableMetadata(preserveFileMetadataFields(input.candidate.metadata, previousMetadata));

  updateBookFromScan(book.id, metadata);
  upsertBookMetadataIdentity({
    bookId: book.id,
    confidence: input.candidate.confidence,
    externalId: input.candidate.externalId,
    externalUrl: input.candidate.externalUrl,
    isbn: metadata.isbn,
    matchedAuthor: metadata.author,
    matchedTitle: metadata.title,
    sourceId: getRakutenBooksSourceId(),
  });

  metadataServiceLogger.info(
    {
      bookFileId: bookFile.id,
      bookId: book.id,
      confidence: input.candidate.confidence,
      externalId: input.candidate.externalId,
      isbn: metadata.isbn,
      sourceId: getRakutenBooksSourceId(),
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
