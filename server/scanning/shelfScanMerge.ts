import type {Logger} from 'pino';

import {
  createBook,
  updateBookFromScan,
} from '../books/bookRepository.js';
import {
  createBookFile,
  updateBookFileFromScan,
} from '../books/bookFileRepository.js';
import {registerTrackingSubscriptionsForScannedBook} from '../tracking/trackingService.js';
import type {PreparedFileScanResult} from './shelfScanPreparation.js';
import type {BookFileRecord, BookRecord, ShelfRecord, ShelfScanResult} from '../types.js';

export function applyPreparedScanResult(input: {
  booksByFingerprint: Map<string, BookRecord>;
  existingBookFilesByStoredPath: Map<string, BookFileRecord>;
  logger: Logger;
  preparedScanResult: Exclude<PreparedFileScanResult, {kind: 'error'} | {kind: 'unchanged'}>;
  result: ShelfScanResult;
  shelf: ShelfRecord;
}) {
  const {preparedScanResult} = input;

  if (preparedScanResult.kind === 'refresh') {
    updateBookFileFromScan(preparedScanResult.existingBookFile.id, {
      bookId: preparedScanResult.existingBookFile.bookId,
      contentFingerprint: preparedScanResult.existingBookFile.contentFingerprint,
      fileMtime: preparedScanResult.fileMtime,
      fileName: preparedScanResult.fileName,
      fileSize: preparedScanResult.fileSize,
      lastScannedAt: preparedScanResult.scannedAt,
      sourceType: preparedScanResult.sourceType,
    });
    input.existingBookFilesByStoredPath.set(preparedScanResult.storedPath, {
      ...preparedScanResult.existingBookFile,
      fileMtime: preparedScanResult.fileMtime,
      fileName: preparedScanResult.fileName,
      fileSize: preparedScanResult.fileSize,
      isMissing: false,
      lastScannedAt: preparedScanResult.scannedAt,
      sourceType: preparedScanResult.sourceType,
      updatedAt: preparedScanResult.scannedAt,
    });
    input.result.updatedFileCount += 1;
    input.logger.info(
      {
        bookFileId: preparedScanResult.existingBookFile.id,
        bookId: preparedScanResult.existingBookFile.bookId,
        sourceType: preparedScanResult.sourceType,
        storedPath: preparedScanResult.storedPath,
      },
      'Refreshed scanned book file',
    );
    return;
  }

  const existingPathBook = preparedScanResult.existingBookFile
    ? input.booksByFingerprint.get(preparedScanResult.existingBookFile.contentFingerprint) ?? null
    : null;
  let book = existingPathBook ?? input.booksByFingerprint.get(preparedScanResult.contentFingerprint) ?? null;
  const bookExisted = book !== null;

  if (!book) {
    book = createBook({
      author: preparedScanResult.metadata.author,
      contentFingerprint: preparedScanResult.contentFingerprint,
      cover: preparedScanResult.metadata.cover,
      coverThumbnail: preparedScanResult.metadata.coverThumbnail,
      description: preparedScanResult.metadata.description,
      publisher: preparedScanResult.metadata.publisher,
      language: preparedScanResult.metadata.language,
      publishedAt: preparedScanResult.metadata.publishedAt,
      isbn: preparedScanResult.metadata.isbn,
      serialStartedAt: preparedScanResult.metadata.serialStartedAt,
      serialUpdatedAt: preparedScanResult.metadata.serialUpdatedAt,
      serialUrl: preparedScanResult.metadata.serialUrl,
      subjects: preparedScanResult.metadata.subjects,
      shelfId: input.shelf.id,
      title: preparedScanResult.metadata.title,
    });
    input.booksByFingerprint.set(preparedScanResult.contentFingerprint, book);
    input.result.importedBookCount += 1;
  } else {
    const updatedBook = {
      ...book,
      ...preparedScanResult.metadata,
      contentFingerprint: preparedScanResult.contentFingerprint,
      serialStartedAt: preparedScanResult.metadata.serialStartedAt || book.serialStartedAt,
      serialUpdatedAt: preparedScanResult.metadata.serialUpdatedAt || book.serialUpdatedAt,
      serialUrl: preparedScanResult.metadata.serialUrl || book.serialUrl,
    };

    updateBookFromScan(book.id, {
      ...preparedScanResult.metadata,
      contentFingerprint: preparedScanResult.contentFingerprint,
      serialStartedAt: preparedScanResult.metadata.serialStartedAt || book.serialStartedAt,
      serialUpdatedAt: preparedScanResult.metadata.serialUpdatedAt || book.serialUpdatedAt,
      serialUrl: preparedScanResult.metadata.serialUrl || book.serialUrl,
    });
    input.booksByFingerprint.delete(book.contentFingerprint);
    input.booksByFingerprint.set(preparedScanResult.contentFingerprint, updatedBook);
    book = updatedBook;
  }

  registerTrackingSubscriptionsForScannedBook({
    book,
    shelf: input.shelf,
  });

  if (preparedScanResult.existingBookFile) {
    updateBookFileFromScan(preparedScanResult.existingBookFile.id, {
      bookId: book.id,
      contentFingerprint: preparedScanResult.contentFingerprint,
      fileMtime: preparedScanResult.fileMtime,
      fileName: preparedScanResult.fileName,
      fileSize: preparedScanResult.fileSize,
      lastScannedAt: preparedScanResult.scannedAt,
      sourceType: preparedScanResult.sourceType,
    });
    input.existingBookFilesByStoredPath.set(preparedScanResult.storedPath, {
      ...preparedScanResult.existingBookFile,
      bookId: book.id,
      contentFingerprint: preparedScanResult.contentFingerprint,
      fileMtime: preparedScanResult.fileMtime,
      fileName: preparedScanResult.fileName,
      fileSize: preparedScanResult.fileSize,
      isMissing: false,
      lastScannedAt: preparedScanResult.scannedAt,
      sourceType: preparedScanResult.sourceType,
      updatedAt: preparedScanResult.scannedAt,
    });
    input.result.updatedFileCount += 1;
    input.logger.info(
      {
        bookFileId: preparedScanResult.existingBookFile.id,
        bookId: book.id,
        sourceType: preparedScanResult.sourceType,
        storedPath: preparedScanResult.storedPath,
        title: preparedScanResult.metadata.title,
      },
      'Updated scanned book file',
    );
    return;
  }

  const createdBookFile = createBookFile({
    bookId: book.id,
    contentFingerprint: preparedScanResult.contentFingerprint,
    fileMtime: preparedScanResult.fileMtime,
    fileName: preparedScanResult.fileName,
    fileSize: preparedScanResult.fileSize,
    lastScannedAt: preparedScanResult.scannedAt,
    shelfId: input.shelf.id,
    sourceType: preparedScanResult.sourceType,
    storedPath: preparedScanResult.storedPath,
  });
  input.existingBookFilesByStoredPath.set(preparedScanResult.storedPath, createdBookFile);

  if (bookExisted) {
    input.result.duplicateFileCount += 1;
    input.logger.info(
      {
        bookFileId: createdBookFile.id,
        bookId: book.id,
        sourceType: preparedScanResult.sourceType,
        storedPath: preparedScanResult.storedPath,
        title: preparedScanResult.metadata.title,
      },
      'Linked duplicate scanned book file',
    );
    return;
  }

  input.logger.info(
    {
      bookFileId: createdBookFile.id,
      bookId: book.id,
      shelfId: input.shelf.id,
      sourceType: preparedScanResult.sourceType,
      storedPath: preparedScanResult.storedPath,
      title: preparedScanResult.metadata.title,
    },
    'Imported scanned book',
  );
}
