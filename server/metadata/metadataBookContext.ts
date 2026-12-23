import {
  getBookFileById,
} from '../books/bookFileRepository.js';
import {
  getCatalogBookById,
} from '../books/catalogBookRepository.js';
import {listShelves} from '../library/shelfRepository.js';
import type {BookFileRecord, CatalogBookRecord, MetadataBookItemRecord, ShelfRecord} from '../types.js';
import {getCompanionInfo} from './navigationRepository.js';
import {resolveSeriesName, toMetadataRecord} from './metadataRecords.js';

export interface MetadataBookContext {
  book: CatalogBookRecord;
  bookFile: BookFileRecord;
  previousMetadata: MetadataBookItemRecord['currentMetadata'];
  shelf: ShelfRecord;
}

export class MetadataBookNotFoundError extends Error {
  constructor() {
    super('Metadata book not found.');
    this.name = 'MetadataBookNotFoundError';
  }
}

export function getMetadataBookContext(bookFileId: string): MetadataBookContext {
  const bookFile = getBookFileById(bookFileId);

  if (!bookFile || bookFile.isMissing) {
    throw new MetadataBookNotFoundError();
  }

  const book = getCatalogBookById(bookFile.bookId, 'base');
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

export function toMetadataBookItemRecord(input: {
  book: CatalogBookRecord;
  bookFile: BookFileRecord;
  shelf: ShelfRecord;
}): MetadataBookItemRecord {
  const companion = getCompanionInfo(input.book.id);
  return {
    ...(companion?.fields.length ? {companionFields: companion.fields} : {}),
    bookFileId: input.bookFile.id,
    bookId: input.book.id,
    currentMetadata: toMetadataRecord(input.book),
    fileName: input.bookFile.fileName,
    seriesName: companion?.seriesName ?? resolveSeriesName(input.shelf, input.bookFile),
    shelfBookType: input.shelf.bookType,
    shelfId: input.shelf.id,
    shelfName: input.shelf.name,
    storedPath: input.bookFile.storedPath,
  };
}
