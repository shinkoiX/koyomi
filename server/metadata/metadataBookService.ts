import path from 'node:path';

import {listBookFilesByShelfId} from '../books/bookFileRepository.js';
import {getCatalogBookById} from '../books/catalogBookRepository.js';
import {updateBookFromScan} from '../books/bookRepository.js';
import {listShelves} from '../library/shelfRepository.js';
import {createLogger} from '../logger.js';
import type {
  EditableBookMetadata,
  MetadataBookItemRecord,
  MetadataScrapeCandidateRecord,
  MetadataScrapeSourceId,
} from '../types.js';
import {upsertBookMetadataIdentity} from './bookMetadataIdentityRepository.js';
import {
  getMetadataBookContext,
  MetadataBookNotFoundError,
  toMetadataBookItemRecord,
} from './metadataBookContext.js';
import {normalizeEditableMetadata} from './metadataRecords.js';
import {getMetadataSourcePluginOrThrow, UnsupportedMetadataScrapeSourceError} from './metadataSourceService.js';

const metadataBookLogger = createLogger({component: 'metadataService'});

export function listMetadataBooks(): MetadataBookItemRecord[] {
  return listShelves().flatMap((shelf) => {
    return listBookFilesByShelfId(shelf.id)
      .filter((bookFile) => !bookFile.isMissing)
      .flatMap((bookFile) => {
        const book = getCatalogBookById(bookFile.bookId, 'base');

        return book ? [toMetadataBookItemRecord({book, bookFile, shelf})] : [];
      });
  });
}

export function updateMetadataBook(
  bookFileId: string,
  metadata: EditableBookMetadata,
): MetadataBookItemRecord {
  const {book, bookFile, shelf} = getMetadataBookContext(bookFileId);

  updateBookFromScan(book.id, {
    ...normalizeEditableMetadata(metadata),
    subjects: book.subjects ?? [],
  });

  const updatedBook = getCatalogBookById(book.id, 'base');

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
  const source = getMetadataSourcePluginOrThrow(input.sourceId);
  const {book, bookFile, previousMetadata, shelf} = getMetadataBookContext(input.bookFileId);
  const searchCandidates = source.searchCandidates;

  if (!searchCandidates) {
    throw new UnsupportedMetadataScrapeSourceError(input.sourceId);
  }

  const candidates = await searchCandidates({
    author: input.author,
    book,
    bookFile,
    fallbackTitle: path.parse(bookFile.fileName).name,
    isbn: input.isbn,
    previousMetadata,
    shelf,
    title: input.title,
  });

  metadataBookLogger.info(
    {
      bookFileId: bookFile.id,
      bookId: book.id,
      candidateCount: candidates.length,
      sourceId: source.id,
    },
    'Found metadata scrape candidates',
  );

  return candidates.map((candidate) => ({...candidate, sourceId: source.id}));
}

export function applyMetadataScrapeCandidate(input: {
  bookFileId: string;
  candidate: MetadataScrapeCandidateRecord;
  sourceId: MetadataScrapeSourceId;
}): MetadataBookItemRecord {
  const source = getMetadataSourcePluginOrThrow(input.sourceId);

  if (!source.searchCandidates || input.candidate.sourceId !== source.id) {
    throw new UnsupportedMetadataScrapeSourceError(input.sourceId);
  }

  const {book, bookFile, previousMetadata, shelf} = getMetadataBookContext(input.bookFileId);
  const metadata = normalizeEditableMetadata(
    source.prepareCandidateMetadata
      ? source.prepareCandidateMetadata({candidate: input.candidate, previousMetadata})
      : input.candidate.metadata,
  );

  updateBookFromScan(book.id, {...metadata, subjects: book.subjects ?? []});
  upsertBookMetadataIdentity({
    bookId: book.id,
    confidence: input.candidate.confidence,
    externalId: input.candidate.externalId,
    externalUrl: input.candidate.externalUrl,
    isbn: metadata.isbn,
    matchedAuthor: metadata.author,
    matchedTitle: metadata.title,
    sourceId: source.id,
  });

  metadataBookLogger.info(
    {
      bookFileId: bookFile.id,
      bookId: book.id,
      confidence: input.candidate.confidence,
      externalId: input.candidate.externalId,
      isbn: metadata.isbn,
      sourceId: source.id,
      title: metadata.title,
    },
    'Applied selected metadata scrape candidate',
  );

  const updatedBook = getCatalogBookById(book.id, 'base');

  if (!updatedBook) {
    throw new MetadataBookNotFoundError();
  }

  return toMetadataBookItemRecord({book: updatedBook, bookFile, shelf});
}
