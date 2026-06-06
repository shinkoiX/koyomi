import path from 'node:path';

import type {EpubBookMetadata} from '../epub/epubMetadataScanner.js';
import {resolveStoredShelfPath} from '../pathUtils.js';
import type {
  BookFileRecord,
  CatalogBookRecord,
  EditableBookMetadata,
  MetadataBookItemRecord,
  ShelfRecord,
} from '../types.js';

export function toMetadataRecord(book: CatalogBookRecord): MetadataBookItemRecord['currentMetadata'] {
  return {
    author: book.author === 'Unknown author' ? '' : book.author,
    cover: book.cover,
    coverThumbnail: book.coverThumbnail ?? '',
    description: book.description ?? '',
    isbn: book.isbn ?? '',
    language: book.language ?? '',
    publishedAt: book.publishedAt ?? '',
    publisher: book.publisher ?? '',
    serialUrl: book.serialUrl ?? '',
    serialStartedAt: book.serialStartedAt ?? '',
    serialUpdatedAt: book.serialUpdatedAt ?? '',
    title: book.title,
  };
}

export function normalizeEpubMetadata(metadata: EpubBookMetadata): MetadataBookItemRecord['currentMetadata'] {
  return {
    author: metadata.author,
    cover: metadata.cover,
    coverThumbnail: metadata.coverThumbnail,
    description: metadata.description,
    isbn: metadata.isbn,
    language: metadata.language,
    publishedAt: metadata.publishedAt,
    publisher: metadata.publisher,
    serialStartedAt: metadata.serialStartedAt,
    serialUpdatedAt: metadata.serialUpdatedAt,
    serialUrl: metadata.serialUrl,
    title: metadata.title,
  };
}

export function normalizeEditableMetadata(metadata: EditableBookMetadata): EditableBookMetadata {
  return {
    author: normalizeMetadataText(metadata.author),
    cover: normalizeMetadataText(metadata.cover),
    coverThumbnail: normalizeMetadataText(metadata.coverThumbnail),
    description: normalizeMetadataText(metadata.description),
    isbn: normalizeMetadataText(metadata.isbn),
    language: normalizeMetadataText(metadata.language),
    publishedAt: normalizeMetadataText(metadata.publishedAt),
    publisher: normalizeMetadataText(metadata.publisher),
    serialUrl: normalizeMetadataText(metadata.serialUrl),
    serialStartedAt: normalizeMetadataText(metadata.serialStartedAt),
    serialUpdatedAt: normalizeMetadataText(metadata.serialUpdatedAt),
    title: normalizeMetadataText(metadata.title) || 'Untitled',
  };
}

export function preserveFileMetadataFields(
  metadata: EditableBookMetadata,
  previousMetadata: EditableBookMetadata,
): EditableBookMetadata {
  return {
    ...metadata,
    cover: previousMetadata.cover,
    coverThumbnail: previousMetadata.coverThumbnail,
    serialUrl: previousMetadata.serialUrl,
    serialStartedAt: previousMetadata.serialStartedAt,
    serialUpdatedAt: previousMetadata.serialUpdatedAt,
  };
}

export function resolveSeriesName(shelf: ShelfRecord, bookFile: BookFileRecord) {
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

export function buildEmptyMetadata(): MetadataBookItemRecord['currentMetadata'] {
  return {
    author: '',
    cover: '',
    coverThumbnail: '',
    description: '',
    isbn: '',
    language: '',
    publishedAt: '',
    publisher: '',
    serialUrl: '',
    serialStartedAt: '',
    serialUpdatedAt: '',
    title: '',
  };
}

function normalizeMetadataText(value: unknown) {
  return typeof value === 'string' ? value.trim() : '';
}
