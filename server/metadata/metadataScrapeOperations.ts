import path from 'node:path';

import {
  getBookFileById,
} from '../books/bookFileRepository.js';
import {updateBookFromScan} from '../books/bookRepository.js';
import {getCatalogBookById} from '../books/catalogBookRepository.js';
import {upsertBookMetadataIdentity} from './bookMetadataIdentityRepository.js';
import {scanEpubMetadata} from '../epub/epubMetadataScanner.js';
import {createLogger} from '../logger.js';
import {resolveStoredShelfPath} from '../pathUtils.js';
import type {MetadataScrapeResultRecord} from '../types.js';
import {
  getRakutenBooksSourceId,
  scrapeRakutenBooksMetadata,
} from './rakutenBooksMetadataSource.js';
import {normalizeEpubMetadata, toMetadataRecord} from './metadataRecords.js';
import {buildSkippedResult} from './metadataScrapeResults.js';

const metadataServiceLogger = createLogger({component: 'metadataService'});

export async function scrapeFileMetadata(bookFileId: string): Promise<MetadataScrapeResultRecord> {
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

export async function scrapeRakutenMetadata(bookFileId: string): Promise<MetadataScrapeResultRecord> {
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
