import path from 'node:path';

import {
  getBookFileById,
} from '../books/bookFileRepository.js';
import {updateBookFromScan} from '../books/bookRepository.js';
import {getCatalogBookById} from '../books/catalogBookRepository.js';
import {listShelves} from '../library/shelfRepository.js';
import {resolveAllowedStoredLibraryPath} from '../library/libraryPathPolicy.js';
import {upsertBookMetadataIdentity} from './bookMetadataIdentityRepository.js';
import {scanEpubMetadata} from '../epub/epubMetadataScanner.js';
import {createLogger} from '../logger.js';
import type {MetadataScrapeResultRecord} from '../types.js';
import type {MetadataSourcePlugin} from '../plugins/pluginContracts.js';
import {normalizeEditableMetadata, normalizeEpubMetadata, toMetadataRecord} from './metadataRecords.js';
import {buildSkippedResult} from './metadataScrapeResults.js';

const metadataServiceLogger = createLogger({component: 'metadataService'});

export async function scrapeFileMetadata(bookFileId: string): Promise<MetadataScrapeResultRecord> {
  const bookFile = getBookFileById(bookFileId);

  if (!bookFile || bookFile.isMissing) {
    return buildSkippedResult(bookFileId, 'Book file is not active.');
  }

  const book = getCatalogBookById(bookFile.bookId, 'base');

  if (!book) {
    return buildSkippedResult(bookFileId, 'Book is not available.');
  }

  const previousMetadata = toMetadataRecord(book);

  try {
    const scrapedMetadata = await scanEpubMetadata({
      contentFingerprint: bookFile.contentFingerprint,
      fallbackTitle: previousMetadata.title || path.parse(bookFile.fileName).name,
      filePath: resolveAllowedStoredLibraryPath(bookFile.storedPath),
    });
    const nextMetadata = normalizeEpubMetadata(scrapedMetadata);

    updateBookFromScan(book.id, {
      ...nextMetadata,
      serialStartedAt: nextMetadata.serialStartedAt || (book.serialStartedAt ?? ''),
      serialUpdatedAt: nextMetadata.serialUpdatedAt || (book.serialUpdatedAt ?? ''),
      serialUrl: nextMetadata.serialUrl || (book.serialUrl ?? ''),
      subjects: book.subjects ?? [],
    });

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

export async function scrapePluginMetadata(
  bookFileId: string,
  source: MetadataSourcePlugin,
): Promise<MetadataScrapeResultRecord> {
  const bookFile = getBookFileById(bookFileId);

  if (!bookFile || bookFile.isMissing) {
    return buildSkippedResult(bookFileId, 'Book file is not active.');
  }

  const book = getCatalogBookById(bookFile.bookId, 'base');

  if (!book) {
    return buildSkippedResult(bookFileId, 'Book is not available.');
  }

  const previousMetadata = toMetadataRecord(book);
  const shelf = listShelves().find((candidate) => candidate.id === bookFile.shelfId) ?? null;

  if (!shelf) {
    return buildSkippedResult(bookFileId, 'Shelf is not available.');
  }

  try {
    const match = await source.scrape({
      book,
      bookFile,
      fallbackTitle: path.parse(bookFile.fileName).name,
      previousMetadata,
      shelf,
    });

    if (!match) {
      return {
        bookFileId,
        bookId: book.id,
        error: `No ${source.name} match found.`,
        previousMetadata,
        status: 'skipped',
      };
    }

    const nextMetadata = normalizeEditableMetadata(match.metadata);

    updateBookFromScan(book.id, {
      ...nextMetadata,
      serialStartedAt: book.serialStartedAt ?? '',
      serialUpdatedAt: book.serialUpdatedAt ?? '',
      serialUrl: book.serialUrl ?? '',
      subjects: book.subjects ?? [],
    });
    upsertBookMetadataIdentity({
      bookId: book.id,
      confidence: match.confidence,
      externalId: match.externalId,
      externalUrl: match.externalUrl,
      isbn: nextMetadata.isbn,
      matchedAuthor: nextMetadata.author,
      matchedTitle: nextMetadata.title,
      sourceId: source.id,
    });

    metadataServiceLogger.info(
      {
        bookFileId,
        bookId: book.id,
        confidence: match.confidence,
        externalId: match.externalId,
        isbn: nextMetadata.isbn,
        sourceId: source.id,
        title: nextMetadata.title,
      },
      'Applied plugin metadata scrape result',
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
        sourceId: source.id,
      },
      'Failed to apply plugin metadata scrape result',
    );

    return {
      bookFileId,
      bookId: book.id,
      error: error instanceof Error ? error.message : `Failed to refresh ${source.name} metadata.`,
      previousMetadata,
      status: 'error',
    };
  }
}
