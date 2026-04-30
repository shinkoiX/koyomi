import path from 'node:path';

import {
  getBookFileById,
  getCatalogBookById,
  listBookFilesByShelfId,
  updateBookFromScan,
} from './bookRepository.js';
import {scanEpubMetadata, type EpubBookMetadata} from './epubMetadataScanner.js';
import {resolveStoredShelfPath} from './pathUtils.js';
import {listShelves} from './shelfRepository.js';
import type {
  BookFileRecord,
  CatalogBookRecord,
  EditableBookMetadata,
  MetadataBookItemRecord,
  MetadataScrapeResultRecord,
  MetadataScrapeSourceId,
  ShelfRecord,
} from './types.js';

export const metadataScrapeSources: Array<{id: MetadataScrapeSourceId; name: string}> = [
  {id: 'file-metadata', name: 'File metadata'},
];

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
  if (input.sourceId !== 'file-metadata') {
    throw new UnsupportedMetadataScrapeSourceError(input.sourceId);
  }

  const results: MetadataScrapeResultRecord[] = [];

  for (const bookFileId of input.bookFileIds) {
    results.push(await scrapeFileMetadata(bookFileId));
  }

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

    return {
      bookFileId,
      bookId: book.id,
      previousMetadata,
      scrapedMetadata: nextMetadata,
      status: 'applied',
    };
  } catch (error) {
    return {
      bookFileId,
      bookId: book.id,
      error: error instanceof Error ? error.message : 'Failed to read file metadata.',
      previousMetadata,
      status: 'error',
    };
  }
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
