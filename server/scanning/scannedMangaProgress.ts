import {createBookContentRevision} from '../books/bookContentRevision.js';
import {getReadingProgress, updateMangaProgressAfterScan} from '../library/readingProgressRepository.js';
import {getMangaBookVolumeFileRecords} from '../manga/mangaVolumeService.js';
import type {BookFileRecord} from '../types.js';

export function reconcileScannedMangaProgress(
  previousFiles: BookFileRecord[],
  changedBookIds: Set<string>,
) {
  if (!changedBookIds.size) return;

  const previousByBook = new Map<string, BookFileRecord[]>();
  for (const file of previousFiles) {
    if (file.isMissing || !changedBookIds.has(file.bookId)) continue;
    const files = previousByBook.get(file.bookId) ?? [];
    files.push(file);
    previousByBook.set(file.bookId, files);
  }

  for (const [bookId, files] of previousByBook) {
    const progress = getReadingProgress(bookId);
    if (!progress || progress.contentRevision !== createBookContentRevision(files)) continue;

    const previousVolume = files.find((file) => file.id === progress.chapterId);
    const volumes = getMangaBookVolumeFileRecords(bookId);
    const currentVolume = volumes.find((volume) => volume.id === progress.chapterId);
    if (!currentVolume || previousVolume?.contentFingerprint !== currentVolume.bookFile.contentFingerprint) {
      continue;
    }

    const revision = createBookContentRevision(volumes.map((volume) => volume.bookFile));
    if (revision !== progress.contentRevision) {
      updateMangaProgressAfterScan(bookId, revision, (currentVolume.order + progress.chapterProgress) / volumes.length);
    }
  }
}
