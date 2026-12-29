import {randomUUID} from 'node:crypto';

import type Database from 'better-sqlite3';

import {createBookContentRevision} from '../books/bookContentRevision.js';
import type {BookFileRow, BookRow} from '../books/bookRowMappers.js';
import type {FileNavigation} from '../metadata/companionTypes.js';
import {compareNaturalText} from '../sortUtils.js';
import type {ShelfRecord} from '../types.js';
import {
  backfillInferredSeriesCompanions,
  mergeCompanionMetadata,
  resolveVolumeBookTitle,
  resolveVolumeCoverAssets,
  stripSplitSeriesCompanionTitle,
  toShelfRecord,
  type ShelfRow,
} from './mangaBookMigrationHelpers.js';

interface ReadingProgressRow {
  book_id: string;
  content_revision: string;
  chapter_id: string;
  chapter_title: string;
  paragraph_index: number;
  paragraph_offset_px: number;
  chapter_progress: number;
  book_progress: number;
  updated_at: string;
}

interface CompanionRow {
  book_id: string;
  metadata: string;
  series_key: string | null;
  series_position: number | null;
  series_name: string | null;
}

interface FileGroup {
  fileFingerprint: string;
  files: BookFileRow[];
  primaryFile: BookFileRow;
  sourceBook: BookRow;
  targetBookId: string;
  reusesSourceBook: boolean;
}

export interface MangaBookModelMigrationReport {
  backfilledSeriesCompanions: number;
  migratedMangaBooks: number;
  splitMangaVolumes: number;
}

export function migrateMangaBooksToPerVolumeModel(database: Database.Database): MangaBookModelMigrationReport {
  const shelves = (database.prepare(`
    SELECT id, name, book_type, watched_path, uploads_path, created_at, updated_at
    FROM shelves
  `).all() as ShelfRow[]).map(toShelfRecord);

  let migratedMangaBooks = 0;
  let splitMangaVolumes = 0;
  let backfilledSeriesCompanions = 0;

  for (const shelf of shelves) {
    if (shelf.bookType === 'Manga') {
      const shelfResult = migrateMangaShelf(database, shelf);
      migratedMangaBooks += shelfResult.migratedMangaBooks;
      splitMangaVolumes += shelfResult.splitMangaVolumes;
      if (shelfResult.migratedMangaBooks > 0) {
        backfilledSeriesCompanions += backfillInferredSeriesCompanions(
          database,
          shelf,
          shelfResult.fileNavByFileId,
        );
      }
      continue;
    }

    backfilledSeriesCompanions += backfillInferredSeriesCompanions(database, shelf);
  }

  return {
    backfilledSeriesCompanions,
    migratedMangaBooks,
    splitMangaVolumes,
  };
}

function migrateMangaShelf(database: Database.Database, shelf: ShelfRecord) {
  const oldBooks = database
    .prepare('SELECT * FROM books WHERE shelf_id = ?')
    .all(shelf.id) as BookRow[];
  const allFiles = database
    .prepare('SELECT * FROM book_files WHERE shelf_id = ?')
    .all(shelf.id) as BookFileRow[];

  if (oldBooks.length === 0 || allFiles.length === 0) {
    return {fileNavByFileId: undefined, migratedMangaBooks: 0, splitMangaVolumes: 0};
  }

  const oldBooksById = new Map(oldBooks.map((book) => [book.id, book]));
  const filesByOldBookId = new Map<string, BookFileRow[]>();
  for (const file of allFiles) {
    const list = filesByOldBookId.get(file.book_id) ?? [];
    list.push(file);
    filesByOldBookId.set(file.book_id, list);
  }

  const needsMigration = oldBooks.some((book) => {
    const files = filesByOldBookId.get(book.id) ?? [];
    if (files.length === 0) return false;
    const distinctFingerprints = new Set(files.map((file) => file.content_fingerprint));
    return distinctFingerprints.size > 1 || !distinctFingerprints.has(book.content_fingerprint);
  });

  if (!needsMigration) {
    return {fileNavByFileId: undefined, migratedMangaBooks: 0, splitMangaVolumes: 0};
  }

  const progressRows = database
    .prepare(`
      SELECT rp.*
      FROM reading_progress rp
      JOIN books b ON b.id = rp.book_id
      WHERE b.shelf_id = ?
    `)
    .all(shelf.id) as ReadingProgressRow[];
  const progressByOldBookId = new Map(progressRows.map((row) => [row.book_id, row]));

  const completedBookAtByOldBookId = new Map(
    (database.prepare(`
      SELECT cb.book_id, cb.completed_at
      FROM completed_books cb
      JOIN books b ON b.id = cb.book_id
      WHERE b.shelf_id = ?
    `).all(shelf.id) as Array<{book_id: string; completed_at: string}>)
      .map((row) => [row.book_id, row.completed_at]),
  );

  const completedVolumeAtByFileId = new Map(
    (database.prepare(`
      SELECT cmv.book_file_id, cmv.completed_at
      FROM completed_manga_volumes cmv
      JOIN book_files bf ON bf.id = cmv.book_file_id
      WHERE bf.shelf_id = ?
    `).all(shelf.id) as Array<{book_file_id: string; completed_at: string}>)
      .map((row) => [row.book_file_id, row.completed_at]),
  );

  const companionByOldBookId = new Map(
    (database.prepare(`
      SELECT bc.*
      FROM book_companions bc
      JOIN books b ON b.id = bc.book_id
      WHERE b.shelf_id = ?
    `).all(shelf.id) as CompanionRow[])
      .map((row) => [row.book_id, row]),
  );

  const fileNavByFileId = loadFileNavigationMap(database, shelf.id);
  const groups = buildFileGroups(allFiles, oldBooksById);
  const claimedOldBookIds = assignTargetBookIds(groups, progressByOldBookId);

  // Temporarily clear old fingerprints in this shelf to avoid transient UNIQUE collisions while splitting.
  const stageFingerprintStatement = database.prepare(
    'UPDATE books SET content_fingerprint = ? WHERE id = ?',
  );
  for (const oldBook of oldBooks) {
    stageFingerprintStatement.run(`migrating:${oldBook.id}`, oldBook.id);
  }

  const {activeFilesByTargetBookId, fileIdToTargetBookId} = writeSplitBooks({
    companionByOldBookId,
    completedBookAtByOldBookId,
    completedVolumeAtByFileId,
    database,
    fileNavByFileId,
    filesByOldBookId,
    groups,
    shelf,
  });

  reconcileReadingProgress({
    activeFilesByTargetBookId,
    claimedOldBookIds,
    database,
    fileIdToTargetBookId,
    filesByOldBookId,
    progressRows,
  });

  // Remove orphaned legacy books whose files were all coalesced into active books (e.g. renamed folders).
  database.prepare(`
    DELETE FROM books
    WHERE shelf_id = ?
      AND NOT EXISTS (
        SELECT 1 FROM book_files bf WHERE bf.book_id = books.id
      )
  `).run(shelf.id);

  return {
    fileNavByFileId,
    migratedMangaBooks: oldBooks.length,
    splitMangaVolumes: groups.length,
  };
}

function loadFileNavigationMap(database: Database.Database, shelfId: string) {
  const rows = database
    .prepare(`
      SELECT fn.file_id, json_extract(fn.data, '$.file') AS file_data
      FROM file_navigation fn
      JOIN book_files bf ON bf.id = fn.file_id
      WHERE bf.shelf_id = ?
    `)
    .all(shelfId) as Array<{file_id: string; file_data: string | null}>;
  const map = new Map<string, FileNavigation>();

  for (const row of rows) {
    if (!row.file_data) continue;
    try {
      map.set(row.file_id, JSON.parse(row.file_data) as FileNavigation);
    } catch {
      // Ignore malformed legacy navigation JSON.
    }
  }

  return map;
}

function buildFileGroups(allFiles: BookFileRow[], oldBooksById: Map<string, BookRow>) {
  const filesByFingerprint = new Map<string, BookFileRow[]>();
  for (const file of allFiles) {
    const list = filesByFingerprint.get(file.content_fingerprint) ?? [];
    list.push(file);
    filesByFingerprint.set(file.content_fingerprint, list);
  }

  const groups: FileGroup[] = [];
  for (const [fileFingerprint, groupFiles] of filesByFingerprint) {
    groupFiles.sort((left, right) => (
      left.is_missing - right.is_missing
      || right.updated_at.localeCompare(left.updated_at)
      || left.id.localeCompare(right.id)
    ));
    const primaryFile = groupFiles[0];
    const sourceBook = oldBooksById.get(primaryFile.book_id);
    if (!sourceBook) continue;
    groups.push({
      fileFingerprint,
      files: groupFiles,
      primaryFile,
      sourceBook,
      targetBookId: '',
      reusesSourceBook: false,
    });
  }

  return groups;
}

function assignTargetBookIds(
  groups: FileGroup[],
  progressByOldBookId: Map<string, ReadingProgressRow>,
) {
  const groupsBySourceBookId = new Map<string, FileGroup[]>();
  for (const group of groups) {
    const list = groupsBySourceBookId.get(group.sourceBook.id) ?? [];
    list.push(group);
    groupsBySourceBookId.set(group.sourceBook.id, list);
  }

  const claimedOldBookIds = new Set<string>();
  for (const [oldBookId, sourceGroups] of groupsBySourceBookId) {
    const activeProgressFileId = progressByOldBookId.get(oldBookId)?.chapter_id;
    sourceGroups.sort((left, right) => {
      const leftMatches = activeProgressFileId && left.files.some((file) => file.id === activeProgressFileId) ? 0 : 1;
      const rightMatches = activeProgressFileId && right.files.some((file) => file.id === activeProgressFileId) ? 0 : 1;
      return leftMatches - rightMatches
        || left.primaryFile.is_missing - right.primaryFile.is_missing
        || compareNaturalText(left.primaryFile.file_name, right.primaryFile.file_name)
        || left.primaryFile.id.localeCompare(right.primaryFile.id);
    });

    for (const group of sourceGroups) {
      if (!claimedOldBookIds.has(oldBookId)) {
        claimedOldBookIds.add(oldBookId);
        group.targetBookId = oldBookId;
        group.reusesSourceBook = true;
      } else {
        group.targetBookId = randomUUID();
      }
    }
  }

  return claimedOldBookIds;
}

function writeSplitBooks(input: {
  companionByOldBookId: Map<string, CompanionRow>;
  completedBookAtByOldBookId: Map<string, string>;
  completedVolumeAtByFileId: Map<string, string>;
  database: Database.Database;
  fileNavByFileId: Map<string, FileNavigation>;
  filesByOldBookId: Map<string, BookFileRow[]>;
  groups: FileGroup[];
  shelf: ShelfRecord;
}) {
  const {database} = input;
  const updateBook = database.prepare(`
    UPDATE books
    SET content_fingerprint = @content_fingerprint, title = @title, author = @author,
        cover = @cover, cover_thumbnail = @cover_thumbnail, description = @description,
        publisher = @publisher, language = @language, published_at = @published_at,
        isbn = @isbn, subjects_json = @subjects_json
    WHERE id = @id
  `);
  const insertBook = database.prepare(`
    INSERT INTO books (
      id, shelf_id, content_fingerprint, title, author, cover, cover_thumbnail,
      description, publisher, language, published_at, isbn,
      serial_url, serial_started_at, serial_updated_at, subjects_json,
      created_at, updated_at
    ) VALUES (
      @id, @shelf_id, @content_fingerprint, @title, @author, @cover, @cover_thumbnail,
      @description, @publisher, @language, @published_at, @isbn,
      '', '', '', @subjects_json, @created_at, @updated_at
    )
  `);
  const updateBookFileBookId = database.prepare('UPDATE book_files SET book_id = ? WHERE id = ?');
  const updateScrapeItemBookId = database.prepare('UPDATE metadata_scrape_job_items SET book_id = ? WHERE book_file_id = ?');
  const upsertCompanion = database.prepare(`
    INSERT INTO book_companions (book_id, metadata, series_key, series_position, series_name)
    VALUES (?, ?, NULL, ?, NULL)
    ON CONFLICT(book_id) DO UPDATE SET
      metadata = excluded.metadata,
      series_position = COALESCE(excluded.series_position, book_companions.series_position)
  `);
  const insertCompleted = database.prepare(`
    INSERT INTO completed_books (book_id, completed_at) VALUES (?, ?) ON CONFLICT(book_id) DO NOTHING
  `);
  const deleteCompleted = database.prepare('DELETE FROM completed_books WHERE book_id = ?');

  const fileIdToTargetBookId = new Map<string, string>();
  const activeFilesByTargetBookId = new Map<string, BookFileRow[]>();

  for (const group of input.groups) {
    const {sourceBook, primaryFile} = group;
    const navFile = input.fileNavByFileId.get(primaryFile.id);
    const sourceActiveFiles = (input.filesByOldBookId.get(sourceBook.id) ?? []).filter((file) => file.is_missing === 0);
    const isSingleVolumeLegacyBook = sourceActiveFiles.length <= 1;
    const coverAssets = resolveVolumeCoverAssets(
      group.fileFingerprint,
      sourceBook.cover,
      sourceBook.cover_thumbnail,
    );
    const title = resolveVolumeBookTitle({
      fileName: primaryFile.file_name,
      isSingleVolumeLegacyBook,
      navTitle: navFile?.title,
      sourceBookTitle: sourceBook.title,
      storedPath: primaryFile.stored_path,
    });
    const metadata = mergeCompanionMetadata(sourceBook, navFile?.metadata);

    if (group.reusesSourceBook) {
      updateBook.run({
        id: group.targetBookId,
        content_fingerprint: group.fileFingerprint,
        title,
        author: metadata.author,
        cover: coverAssets.cover,
        cover_thumbnail: coverAssets.coverThumbnail,
        description: metadata.description,
        publisher: metadata.publisher,
        language: metadata.language,
        published_at: metadata.publishedAt,
        isbn: metadata.isbn,
        subjects_json: metadata.subjectsJson,
      });
    } else {
      insertBook.run({
        id: group.targetBookId,
        shelf_id: input.shelf.id,
        content_fingerprint: group.fileFingerprint,
        title,
        author: metadata.author,
        cover: coverAssets.cover,
        cover_thumbnail: coverAssets.coverThumbnail,
        description: metadata.description,
        publisher: metadata.publisher,
        language: metadata.language,
        published_at: metadata.publishedAt,
        isbn: metadata.isbn,
        subjects_json: metadata.subjectsJson,
        created_at: primaryFile.created_at,
        updated_at: sourceBook.updated_at,
      });
    }

    for (const file of group.files) {
      updateBookFileBookId.run(group.targetBookId, file.id);
      updateScrapeItemBookId.run(group.targetBookId, file.id);
      fileIdToTargetBookId.set(file.id, group.targetBookId);
      if (file.is_missing === 0) {
        const list = activeFilesByTargetBookId.get(group.targetBookId) ?? [];
        list.push(file);
        activeFilesByTargetBookId.set(group.targetBookId, list);
      }
    }

    const oldCompanion = input.companionByOldBookId.get(sourceBook.id);
    if (oldCompanion && oldCompanion.metadata !== '{}') {
      const carriedMetadata = stripSplitSeriesCompanionTitle(oldCompanion.metadata, isSingleVolumeLegacyBook);
      if (carriedMetadata !== '{}' || navFile?.position != null) {
        upsertCompanion.run(group.targetBookId, carriedMetadata, navFile?.position ?? null);
      }
    }

    const volumeCompletedAt = group.files
      .map((file) => input.completedVolumeAtByFileId.get(file.id))
      .find((value): value is string => Boolean(value))
      ?? (primaryFile.is_missing === 0 ? input.completedBookAtByOldBookId.get(sourceBook.id) : undefined);

    if (volumeCompletedAt) {
      insertCompleted.run(group.targetBookId, volumeCompletedAt);
    } else if (group.reusesSourceBook) {
      deleteCompleted.run(group.targetBookId);
    }
  }

  return {activeFilesByTargetBookId, fileIdToTargetBookId};
}

function reconcileReadingProgress(input: {
  activeFilesByTargetBookId: Map<string, BookFileRow[]>;
  claimedOldBookIds: Set<string>;
  database: Database.Database;
  fileIdToTargetBookId: Map<string, string>;
  filesByOldBookId: Map<string, BookFileRow[]>;
  progressRows: ReadingProgressRow[];
}) {
  const deleteProgress = input.database.prepare('DELETE FROM reading_progress WHERE book_id = ?');
  const upsertProgress = input.database.prepare(`
    INSERT INTO reading_progress (
      book_id, content_revision, chapter_id, chapter_title,
      paragraph_index, paragraph_offset_px, chapter_progress, book_progress, updated_at
    ) VALUES (
      @book_id, @content_revision, @chapter_id, @chapter_title,
      @paragraph_index, @paragraph_offset_px, @chapter_progress, @book_progress, @updated_at
    )
    ON CONFLICT(book_id) DO UPDATE SET
      content_revision = excluded.content_revision,
      chapter_id = excluded.chapter_id,
      chapter_title = excluded.chapter_title,
      paragraph_index = excluded.paragraph_index,
      paragraph_offset_px = excluded.paragraph_offset_px,
      chapter_progress = excluded.chapter_progress,
      book_progress = excluded.book_progress,
      updated_at = excluded.updated_at
    WHERE excluded.updated_at >= reading_progress.updated_at
  `);

  for (const progress of input.progressRows) {
    const oldFiles = (input.filesByOldBookId.get(progress.book_id) ?? []).filter((file) => file.is_missing === 0);
    const targetBookId = input.fileIdToTargetBookId.get(progress.chapter_id)
      ?? (input.claimedOldBookIds.has(progress.book_id) ? progress.book_id : undefined);

    if (!targetBookId) continue;

    const activeFiles = input.activeFilesByTargetBookId.get(targetBookId) ?? [];
    if (activeFiles.length === 0) continue;

    const newRevision = createBookContentRevision(
      [...activeFiles]
        .sort((left, right) => left.id.localeCompare(right.id))
        .map((file) => ({
          contentFingerprint: file.content_fingerprint,
          fileMtime: file.file_mtime,
          id: file.id,
        })),
    );
    const newBookProgress = oldFiles.length > 1 ? progress.chapter_progress : progress.book_progress;

    if (targetBookId !== progress.book_id) {
      deleteProgress.run(progress.book_id);
    }

    upsertProgress.run({
      ...progress,
      book_id: targetBookId,
      book_progress: newBookProgress,
      content_revision: newRevision,
    });
  }
}
