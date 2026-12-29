import fs from 'node:fs';

import {volumeInfo} from '../books/volumeLabels.js';
import {listBookFilesByBookId, updateBookFilePageCount} from '../books/bookFileRepository.js';
import {getCoverThumbnailAssetPaths} from '../epub/coverAssetProcessor.js';
import {isBookCompleted} from '../library/completedBookRepository.js';
import {getCompanionInfo, getFileNavigation} from '../metadata/navigationRepository.js';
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
  const volumes = getMangaBookVolumeFileRecords(bookId);
  const bookCompleted = isBookCompleted(bookId);
  const completedVolumeIds = new Set(listCompletedMangaVolumeIds(bookId));

  return Promise.all(volumes.map(async (volume) => {
    const {bookFile} = volume;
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
      ...volume,
      coverThumbnail: pageEntries
        ? await getMangaVolumeCoverThumbnail(bookFile, filePath, pageEntries)
        : existingThumbnail.publicPath,
      isCompleted: volumes.length === 1 ? bookCompleted : completedVolumeIds.has(bookFile.id),
      pageCount,
    };
  }));
}

export function getMangaBookVolumeFileRecords(bookId: string): MangaBookVolumeFileRecord[] {
  const companion = getCompanionInfo(bookId);
  return listBookFilesByBookId(bookId)
    .filter((file) => !file.isMissing)
    .map((file) => {
      const data = getFileNavigation(file);
      const fileTitle = stripMangaArchiveExtension(file.fileName);
      const title = data.title ?? fileTitle;
      const volume = volumeInfo({
        fileTitle,
        position: data.position ?? companion?.seriesPosition,
        seriesName: companion?.seriesName,
        title,
      });
      return {
        id: file.id,
        bookFile: file,
        title,
        ...(volume && {volume}),
        ...(data.metadata && {metadata: data.metadata}),
        ...(data.navigation?.length ? {navigation: data.navigation} : {}),
      };
    })
    .sort((a, b) => (a.volume?.number ?? Infinity) - (b.volume?.number ?? Infinity)
      || compareNaturalText(a.bookFile.fileName, b.bookFile.fileName)
      || compareNaturalText(a.bookFile.storedPath, b.bookFile.storedPath))
    .map((volume, order) => ({...volume, order}));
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
