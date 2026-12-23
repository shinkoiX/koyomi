import fs from 'node:fs';

import {listBookFilesByBookId, updateBookFilePageCount} from '../books/bookFileRepository.js';
import {getCoverThumbnailAssetPaths} from '../epub/coverAssetProcessor.js';
import {getFileNavigation} from '../metadata/navigationRepository.js';
import {resolveStoredShelfPath} from '../pathUtils.js';
import {compareNaturalText} from '../sortUtils.js';
import type {BookChaptersPayload, BookFileRecord, ReaderChapterRecord} from '../types.js';
import {extractMangaArchiveCoverAssets} from './mangaArchiveScanner.js';
import {stripMangaArchiveExtension} from './mangaBookGrouping.js';
import {getCachedMangaVolumeSource} from './mangaSourceLoader.js';
import type {MangaPageEntry} from './mangaSourceTypes.js';
import {listCompletedMangaVolumeIds} from './mangaVolumeCompletionRepository.js';

export interface MangaBookVolumeRecord extends ReaderChapterRecord {
  bookFile: BookFileRecord;
  coverThumbnail: string;
  pageCount: number;
}

export interface MangaBookVolumeFileRecord extends ReaderChapterRecord {
  bookFile: BookFileRecord;
}

export async function getMangaBookVolumes(bookId: string): Promise<BookChaptersPayload> {
  const volumes = await getMangaBookVolumeRecords(bookId);

  return {
    bookId,
    chapters: volumes.map(({bookFile: _bookFile, ...volume}) => volume),
  };
}

export async function getMangaBookVolumeRecords(bookId: string): Promise<MangaBookVolumeRecord[]> {
  const bookFiles = getSortedActiveVolumeFiles(listBookFilesByBookId(bookId));
  const completedVolumeIds = new Set(listCompletedMangaVolumeIds(bookId));

  return Promise.all(bookFiles.map(async (bookFile, index) => {
    const filePath = resolveStoredShelfPath(bookFile.storedPath);
    const existingThumbnail = getCoverThumbnailAssetPaths({
      contentFingerprint: bookFile.contentFingerprint,
    });
    const needsSource = bookFile.pageCount === 0 || !fs.existsSync(existingThumbnail.filePath);
    const pageEntries = needsSource
      ? (await getCachedMangaVolumeSource(bookFile)).pages
      : null;
    const pageCount = pageEntries?.length ?? bookFile.pageCount;

    if (bookFile.pageCount !== pageCount) {
      updateBookFilePageCount(bookFile.id, pageCount);
    }

    return {
      bookFile,
      coverThumbnail: pageEntries
        ? await getMangaVolumeCoverThumbnail(bookFile, filePath, pageEntries)
        : existingThumbnail.publicPath,
      id: bookFile.id,
      isCompleted: completedVolumeIds.has(bookFile.id),
      order: index,
      pageCount,
      ...volumeNavigation(bookFile),
    };
  }));
}

export function getMangaBookVolumeFileRecords(bookId: string): MangaBookVolumeFileRecord[] {
  return getSortedActiveVolumeFiles(listBookFilesByBookId(bookId)).map((bookFile, index) => ({
    bookFile,
    id: bookFile.id,
    order: index,
    ...volumeNavigation(bookFile),
  }));
}

async function getMangaVolumeCoverThumbnail(
  bookFile: BookFileRecord,
  filePath: string,
  pageEntries: MangaPageEntry[],
) {
  const existingThumbnail = getCoverThumbnailAssetPaths({
    contentFingerprint: bookFile.contentFingerprint,
  });

  if (fs.existsSync(existingThumbnail.filePath)) {
    return existingThumbnail.publicPath;
  }

  const coverAssets = await extractMangaArchiveCoverAssets({
    contentFingerprint: bookFile.contentFingerprint,
    filePath,
    pageEntries,
  });

  return coverAssets.coverThumbnail;
}

export function getSortedActiveVolumeFiles(bookFiles: BookFileRecord[]) {
  return bookFiles
    .filter((bookFile) => !bookFile.isMissing)
    .sort((left, right) =>
      compareNaturalText(getVolumeTitle(left.fileName), getVolumeTitle(right.fileName))
      || compareNaturalText(left.storedPath, right.storedPath),
    );
}

function volumeNavigation(file: BookFileRecord) {
  const data = getFileNavigation(file);
  return {
    title: data.title ?? getVolumeTitle(file.fileName),
    ...(data.metadata ? {metadata: data.metadata} : {}),
    ...(data.navigation?.length ? {navigation: data.navigation} : {}),
  };
}

function getVolumeTitle(fileName: string) {
  return stripMangaArchiveExtension(fileName);
}
