import path from 'node:path';

import {
  getBookFileById,
  getCatalogBookById,
  listBookFilesByShelfId,
  updateBookFromScan,
} from './bookRepository.js';
import {upsertBookMetadataIdentity} from './bookMetadataIdentityRepository.js';
import {getPluginSettings} from './appSettingsRepository.js';
import {scanEpubMetadata, type EpubBookMetadata} from './epubMetadataScanner.js';
import {createLogger} from './logger.js';
import {resolveStoredShelfPath} from './pathUtils.js';
import {getRakutenBooksConfigStatus, rakutenBooksPluginId} from './pluginConfigRepository.js';
import {
  getRakutenBooksSourceId,
  scrapeRakutenBooksMetadata,
  searchRakutenBooksCandidates,
} from './rakutenBooksMetadataSource.js';
import {listShelves} from './shelfRepository.js';
import type {
  BookFileRecord,
  CatalogBookRecord,
  EditableBookMetadata,
  MetadataBookItemRecord,
  MetadataScrapeCandidateRecord,
  MetadataScrapeResultRecord,
  MetadataScrapeSourceId,
  ShelfRecord,
} from './types.js';

const metadataServiceLogger = createLogger({component: 'metadataService'});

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

        return [{
          bookFileId: bookFile.id,
          bookId: book.id,
          currentMetadata: toMetadataRecord(book),
          fileName: bookFile.fileName,
          seriesName: resolveSeriesName(shelf, bookFile),
          shelfId: shelf.id,
          shelfName: shelf.name,
          storedPath: bookFile.storedPath,
        }];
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
  const bookFile = getBookFileById(bookFileId);

  if (!bookFile || bookFile.isMissing) {
    throw new MetadataBookNotFoundError();
  }

  const book = getCatalogBookById(bookFile.bookId);

  if (!book) {
    throw new MetadataBookNotFoundError();
  }

  updateBookFromScan(book.id, normalizeEditableMetadata(metadata));

  const updatedBook = getCatalogBookById(book.id);
  const shelf = listShelves().find((candidate) => candidate.id === bookFile.shelfId) ?? null;

  if (!updatedBook || !shelf) {
    throw new MetadataBookNotFoundError();
  }

  return {
    bookFileId: bookFile.id,
    bookId: updatedBook.id,
    currentMetadata: toMetadataRecord(updatedBook),
    fileName: bookFile.fileName,
    seriesName: resolveSeriesName(shelf, bookFile),
    shelfId: shelf.id,
    shelfName: shelf.name,
    storedPath: bookFile.storedPath,
  };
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

  return {
    bookFileId: bookFile.id,
    bookId: updatedBook.id,
    currentMetadata: toMetadataRecord(updatedBook),
    fileName: bookFile.fileName,
    seriesName: resolveSeriesName(shelf, bookFile),
    shelfId: shelf.id,
    shelfName: shelf.name,
    storedPath: bookFile.storedPath,
  };
}

export class MetadataBookNotFoundError extends Error {
  constructor() {
    super('Metadata book not found.');
    this.name = 'MetadataBookNotFoundError';
  }
}

export class UnsupportedMetadataScrapeSourceError extends Error {
  constructor(sourceId: string) {
    super(`Metadata source is not supported: ${sourceId}`);
    this.name = 'UnsupportedMetadataScrapeSourceError';
  }
}

function getMetadataBookContext(bookFileId: string) {
  const bookFile = getBookFileById(bookFileId);

  if (!bookFile || bookFile.isMissing) {
    throw new MetadataBookNotFoundError();
  }

  const book = getCatalogBookById(bookFile.bookId);
  const shelf = listShelves().find((candidate) => candidate.id === bookFile.shelfId) ?? null;

  if (!book || !shelf) {
    throw new MetadataBookNotFoundError();
  }

  return {
    book,
    bookFile,
    previousMetadata: toMetadataRecord(book),
    shelf,
  };
}

async function scrapeFileMetadata(bookFileId: string): Promise<MetadataScrapeResultRecord> {
  const bookFile = getBookFileById(bookFileId);

  if (!bookFile || bookFile.isMissing) {
    return buildSkippedResult(bookFileId, 'Book file is not active.');
  }

  const book = getCatalogBookById(bookFile.bookId);

  if (!book) {
    return buildSkippedResult(bookFileId, 'Book is not available.');
  }

  const previousMetadata = toMetadataRecord(book);

  try {
    const scrapedMetadata = await scanEpubMetadata({
      contentFingerprint: bookFile.contentFingerprint,
      fallbackTitle: previousMetadata.title || path.parse(bookFile.fileName).name,
      filePath: resolveStoredShelfPath(bookFile.storedPath),
    });
    const nextMetadata = normalizeEpubMetadata(scrapedMetadata);

    updateBookFromScan(book.id, nextMetadata);

    metadataServiceLogger.info(
      {
        bookFileId,
        bookId: book.id,
        sourceId: 'file-metadata',
        title: nextMetadata.title,
      },
      'Applied file metadata scrape result',
    );

    return {
      bookFileId,
      bookId: book.id,
      previousMetadata,
      scrapedMetadata: nextMetadata,
      status: 'applied',
    };
  } catch (error) {
    metadataServiceLogger.warn(
      {
        bookFileId,
        bookId: book.id,
        err: error,
        sourceId: 'file-metadata',
      },
      'Failed to apply file metadata scrape result',
    );

    return {
      bookFileId,
      bookId: book.id,
      error: error instanceof Error ? error.message : 'Failed to read file metadata.',
      previousMetadata,
      status: 'error',
    };
  }
}

async function scrapeRakutenMetadata(bookFileId: string): Promise<MetadataScrapeResultRecord> {
  const bookFile = getBookFileById(bookFileId);

  if (!bookFile || bookFile.isMissing) {
    return buildSkippedResult(bookFileId, 'Book file is not active.');
  }

  const book = getCatalogBookById(bookFile.bookId);

  if (!book) {
    return buildSkippedResult(bookFileId, 'Book is not available.');
  }

  const previousMetadata = toMetadataRecord(book);

  try {
    const match = await scrapeRakutenBooksMetadata({
      currentMetadata: previousMetadata,
      fallbackTitle: path.parse(bookFile.fileName).name,
    });

    if (!match) {
      return {
        bookFileId,
        bookId: book.id,
        error: 'No Rakuten Books match found.',
        previousMetadata,
        status: 'skipped',
      };
    }

    updateBookFromScan(book.id, match.metadata);
    upsertBookMetadataIdentity({
      bookId: book.id,
      confidence: match.confidence,
      externalId: match.externalId,
      externalUrl: match.externalUrl,
      isbn: match.metadata.isbn,
      matchedAuthor: match.metadata.author,
      matchedTitle: match.metadata.title,
      sourceId: getRakutenBooksSourceId(),
    });

    metadataServiceLogger.info(
      {
        bookFileId,
        bookId: book.id,
        confidence: match.confidence,
        externalId: match.externalId,
        isbn: match.metadata.isbn,
        sourceId: getRakutenBooksSourceId(),
        title: match.metadata.title,
      },
      'Applied Rakuten Books metadata scrape result',
    );

    return {
      bookFileId,
      bookId: book.id,
      previousMetadata,
      scrapedMetadata: match.metadata,
      status: 'applied',
    };
  } catch (error) {
    metadataServiceLogger.warn(
      {
        bookFileId,
        bookId: book.id,
        err: error,
        sourceId: getRakutenBooksSourceId(),
      },
      'Failed to apply Rakuten Books metadata scrape result',
    );

    return {
      bookFileId,
      bookId: book.id,
      error: error instanceof Error ? error.message : 'Failed to refresh Rakuten Books metadata.',
      previousMetadata,
      status: 'error',
    };
  }
}

function getDurationMs(startedAt: bigint) {
  return Number(process.hrtime.bigint() - startedAt) / 1_000_000;
}

function buildSkippedResult(bookFileId: string, error: string): MetadataScrapeResultRecord {
  return {
    bookFileId,
    bookId: '',
    error,
    previousMetadata: buildEmptyMetadata(),
    status: 'skipped',
  };
}

function toMetadataRecord(book: CatalogBookRecord): MetadataBookItemRecord['currentMetadata'] {
  return {
    author: book.author === 'Unknown author' ? '' : book.author,
    cover: book.cover,
    coverThumbnail: book.coverThumbnail ?? '',
    description: book.description ?? '',
    isbn: book.isbn ?? '',
    language: book.language ?? '',
    publishedAt: book.publishedAt ?? '',
    publisher: book.publisher ?? '',
    subjects: book.subjects ?? [],
    title: book.title,
  };
}

function normalizeEpubMetadata(metadata: EpubBookMetadata): MetadataBookItemRecord['currentMetadata'] {
  return {
    author: metadata.author,
    cover: metadata.cover,
    coverThumbnail: metadata.coverThumbnail,
    description: metadata.description,
    isbn: metadata.isbn,
    language: metadata.language,
    publishedAt: metadata.publishedAt,
    publisher: metadata.publisher,
    subjects: metadata.subjects,
    title: metadata.title,
  };
}

function normalizeEditableMetadata(metadata: EditableBookMetadata): EditableBookMetadata {
  return {
    author: normalizeMetadataText(metadata.author),
    cover: normalizeMetadataText(metadata.cover),
    coverThumbnail: normalizeMetadataText(metadata.coverThumbnail),
    description: normalizeMetadataText(metadata.description),
    isbn: normalizeMetadataText(metadata.isbn),
    language: normalizeMetadataText(metadata.language),
    publishedAt: normalizeMetadataText(metadata.publishedAt),
    publisher: normalizeMetadataText(metadata.publisher),
    subjects: Array.isArray(metadata.subjects)
      ? metadata.subjects.map(normalizeMetadataText).filter((subject) => subject.length > 0)
      : [],
    title: normalizeMetadataText(metadata.title) || 'Untitled',
  };
}

function preserveFileMetadataFields(
  metadata: EditableBookMetadata,
  previousMetadata: EditableBookMetadata,
): EditableBookMetadata {
  return {
    ...metadata,
    cover: previousMetadata.cover,
    coverThumbnail: previousMetadata.coverThumbnail,
  };
}

function normalizeMetadataText(value: unknown) {
  return typeof value === 'string' ? value.trim() : '';
}

function resolveSeriesName(shelf: ShelfRecord, bookFile: BookFileRecord) {
  const rootPath = bookFile.sourceType === 'upload'
    ? resolveStoredShelfPath(shelf.uploadsPath)
    : shelf.watchedPath
      ? resolveStoredShelfPath(shelf.watchedPath)
      : null;

  if (!rootPath) {
    return '';
  }

  const relativePath = path.relative(rootPath, resolveStoredShelfPath(bookFile.storedPath));

  if (!relativePath || relativePath.startsWith('..') || path.isAbsolute(relativePath)) {
    return '';
  }

  const segments = relativePath.split(path.sep).filter(Boolean);

  return segments.length >= 2 ? segments[0] : '';
}

function buildEmptyMetadata(): MetadataBookItemRecord['currentMetadata'] {
  return {
    author: '',
    cover: '',
    coverThumbnail: '',
    description: '',
    isbn: '',
    language: '',
    publishedAt: '',
    publisher: '',
    subjects: [],
    title: '',
  };
}
