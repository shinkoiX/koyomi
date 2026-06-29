import fs from 'node:fs';
import path from 'node:path';

import {listBookFilesByBookId} from '../books/bookFileRepository.js';
import {getCoverThumbnailAssetPaths} from '../epub/coverAssetProcessor.js';
import {resolveStoredShelfPath} from '../pathUtils.js';
import {compareNaturalText} from '../sortUtils.js';
import type {BookChaptersPayload, BookFileRecord} from '../types.js';
import {extractMangaArchiveCoverAssets, readMangaArchiveImageEntries} from './mangaArchiveScanner.js';

export async function getMangaBookVolumes(bookId: string): Promise<BookChaptersPayload> {
  const bookFiles = getSortedActiveVolumeFiles(listBookFilesByBookId(bookId));
  const volumes = await Promise.all(bookFiles.map(async (bookFile, index) => {
    const filePath = resolveStoredShelfPath(bookFile.storedPath);
    const imageEntries = await readMangaArchiveImageEntries(filePath);

    return {
      coverThumbnail: await getMangaVolumeCoverThumbnail(bookFile, filePath, imageEntries),
      id: bookFile.id,
      order: index,
      pageCount: imageEntries.length,
      title: getVolumeTitle(bookFile.fileName),
    };
  }));

  return {
    bookId,
    chapters: volumes,
  };
}

async function getMangaVolumeCoverThumbnail(
  bookFile: BookFileRecord,
  filePath: string,
  imageEntries: Awaited<ReturnType<typeof readMangaArchiveImageEntries>>,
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
    imageEntries,
  });

  return coverAssets.coverThumbnail;
}

function getSortedActiveVolumeFiles(bookFiles: BookFileRecord[]) {
  return bookFiles
    .filter((bookFile) => !bookFile.isMissing)
    .sort((left, right) =>
      compareNaturalText(getVolumeTitle(left.fileName), getVolumeTitle(right.fileName))
      || compareNaturalText(left.storedPath, right.storedPath),
    );
}

function getVolumeTitle(fileName: string) {
  return path.parse(fileName).name;
}
