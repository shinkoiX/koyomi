import fs from 'node:fs';
import path from 'node:path';

import type Database from 'better-sqlite3';

import type {BookRow} from '../books/bookRowMappers.js';
import {coverAssetsDirectoryPath} from '../dataPaths.js';
import {getCoverThumbnailAssetPaths} from '../epub/coverAssetProcessor.js';
import type {CompanionFields, FileNavigation} from '../metadata/companionTypes.js';
import {inferShelfSeries} from '../scanning/bookSeries.js';
import type {ShelfRecord} from '../types.js';
import {stripMangaArchiveExtension} from './mangaBookGrouping.js';

export interface ShelfRow {
  id: string;
  name: string;
  book_type: ShelfRecord['bookType'];
  watched_path: string;
  uploads_path: string;
  created_at: string;
  updated_at: string;
}

const coverExtensions = ['.jpg', '.jpeg', '.png', '.webp', '.avif', '.gif'] as const;

export function toShelfRecord(row: ShelfRow): ShelfRecord {
  return {
    id: row.id,
    name: row.name,
    bookType: row.book_type,
    watchedPath: row.watched_path,
    uploadsPath: row.uploads_path,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function resolveVolumeCoverAssets(
  fileFingerprint: string,
  fallbackCover: string,
  fallbackThumbnail: string,
) {
  const thumbnail = getCoverThumbnailAssetPaths({contentFingerprint: fileFingerprint});
  const hasThumbnail = fs.existsSync(thumbnail.filePath);
  const coverThumbnail = hasThumbnail ? thumbnail.publicPath : fallbackThumbnail;

  for (const extension of coverExtensions) {
    const fileName = `${fileFingerprint}${extension}`;
    if (fs.existsSync(path.join(coverAssetsDirectoryPath, fileName))) {
      return {
        cover: `/api/assets/covers/${fileName}`,
        coverThumbnail: coverThumbnail || `/api/assets/covers/${fileName}`,
      };
    }
  }

  return {
    cover: hasThumbnail ? thumbnail.publicPath : fallbackCover,
    coverThumbnail,
  };
}

export function resolveVolumeBookTitle(input: {
  fileName: string;
  isSingleVolumeLegacyBook: boolean;
  navTitle?: string;
  sourceBookTitle: string;
  storedPath: string;
}) {
  if (input.navTitle?.trim()) {
    return input.navTitle.trim();
  }

  const fileTitle = stripMangaArchiveExtension(input.fileName);
  const parentFolderName = path.basename(path.dirname(input.storedPath));

  if (
    input.isSingleVolumeLegacyBook
    && input.sourceBookTitle.trim()
    && input.sourceBookTitle !== parentFolderName
  ) {
    return input.sourceBookTitle;
  }

  return fileTitle;
}

export function mergeCompanionMetadata(sourceBook: BookRow, fileMetadata?: CompanionFields) {
  return {
    author: fileMetadata?.author ?? sourceBook.author,
    description: fileMetadata?.description ?? sourceBook.description,
    isbn: fileMetadata?.isbn ?? sourceBook.isbn,
    language: fileMetadata?.language ?? sourceBook.language,
    publishedAt: fileMetadata?.publishedAt ?? sourceBook.published_at,
    publisher: fileMetadata?.publisher ?? sourceBook.publisher,
    subjectsJson: fileMetadata?.subjects ? JSON.stringify(fileMetadata.subjects) : sourceBook.subjects_json,
  };
}

export function stripSplitSeriesCompanionTitle(metadataJson: string, isSingleVolumeLegacyBook: boolean) {
  if (isSingleVolumeLegacyBook) {
    return metadataJson;
  }

  try {
    const parsed = JSON.parse(metadataJson) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object' || !('title' in parsed)) {
      return metadataJson;
    }
    const {title: _omittedTitle, ...rest} = parsed;
    return JSON.stringify(rest);
  } catch {
    return '{}';
  }
}

export function backfillInferredSeriesCompanions(
  database: Database.Database,
  shelf: ShelfRecord,
  fileNavByFileId?: Map<string, FileNavigation>,
) {
  const activeFiles = database
    .prepare(`
      SELECT id, book_id, file_name, source_type, stored_path
      FROM book_files
      WHERE shelf_id = ?
        AND is_missing = 0
      ORDER BY datetime(updated_at) DESC, id DESC
    `)
    .all(shelf.id) as Array<{
      id: string;
      book_id: string;
      file_name: string;
      source_type: 'upload' | 'watch';
      stored_path: string;
    }>;

  if (activeFiles.length < 2) {
    return 0;
  }

  const primaryFilesByBookId = new Map<string, {
    bookId: string;
    fileId: string;
    fileName: string;
    sourceType: 'upload' | 'watch';
    storedPath: string;
  }>();
  for (const file of activeFiles) {
    if (!primaryFilesByBookId.has(file.book_id)) {
      primaryFilesByBookId.set(file.book_id, {
        bookId: file.book_id,
        fileId: file.id,
        fileName: file.file_name,
        sourceType: file.source_type,
        storedPath: file.stored_path,
      });
    }
  }

  const books = database
    .prepare('SELECT id, title FROM books WHERE shelf_id = ?')
    .all(shelf.id) as Array<{id: string; title: string}>;
  const inferred = inferShelfSeries(shelf, [...primaryFilesByBookId.values()], books);
  if (inferred.size === 0) {
    return 0;
  }

  const selectCompanion = database.prepare(
    'SELECT series_key FROM book_companions WHERE book_id = ?',
  );
  const upsertSeries = database.prepare(`
    INSERT INTO book_companions (book_id, metadata, series_key, series_position, series_name)
    VALUES (?, '{}', ?, ?, ?)
    ON CONFLICT(book_id) DO UPDATE SET
      series_key = excluded.series_key,
      series_position = COALESCE(book_companions.series_position, excluded.series_position),
      series_name = excluded.series_name
    WHERE book_companions.series_key IS NULL
  `);

  let updatedCount = 0;
  for (const [bookId, series] of inferred) {
    const existing = selectCompanion.get(bookId) as {series_key: string | null} | undefined;
    if (existing?.series_key) {
      continue;
    }

    const fileId = primaryFilesByBookId.get(bookId)?.fileId;
    const explicitPosition = fileId ? fileNavByFileId?.get(fileId)?.position : undefined;
    const position = explicitPosition ?? series.position ?? null;
    const result = upsertSeries.run(bookId, series.key, position, series.name);
    updatedCount += result.changes;
  }

  return updatedCount;
}
