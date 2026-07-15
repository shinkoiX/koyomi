import fs from 'node:fs';

import {getActiveBookFileByBookId} from '../../books/bookFileRepository.js';
import {resolveAllowedStoredLibraryPath} from '../../library/libraryPathPolicy.js';
import type {
  BookRecord,
  ShelfRecord,
  TrackingSettingsRecord,
  TrackingSubscriptionRecord,
} from '../../types.js';
import {
  downloadKakuyomuChapters,
  downloadKakuyomuWork,
  fetchKakuyomuWorkData,
} from './kakuyomuDownloader.js';
import type {
  KakuyomuBookData,
  KakuyomuChapterRef,
  KakuyomuDownloadedBook,
  KakuyomuDownloadedChapter,
} from './kakuyomuDownloaderTypes.js';
import {
  readKakuyomuEpubState,
  writeKakuyomuEpub,
  writeKakuyomuEpubFile,
} from './kakuyomuEpubWriter.js';

export async function checkKakuyomuUpdate(input: {
  book: BookRecord | null;
  subscription: TrackingSubscriptionRecord;
}) {
  const remoteBook = await fetchKakuyomuWorkData(input.subscription.externalUrl);
  const localUpdatedAt = input.book?.serialUpdatedAt ?? '';

  if (!input.book) {
    return {
      localUpdatedAt,
      pendingEpisodeCount: flattenChapters(remoteBook.sections).length,
      remoteUpdatedAt: remoteBook.meta.updatedAt,
      shouldDownload: true,
      title: remoteBook.meta.title,
    };
  }

  const localState = await readLocalKakuyomuState(input.book);

  if (!localState || localState.manifest.meta.workId !== remoteBook.meta.workId) {
    return {
      localUpdatedAt,
      pendingEpisodeCount: flattenChapters(remoteBook.sections).length,
      remoteUpdatedAt: remoteBook.meta.updatedAt,
      shouldDownload: true,
      title: remoteBook.meta.title,
    };
  }

  const localEpisodeIds = new Set(localState.manifest.chapters.map((chapter) => chapter.id));
  const pendingEpisodeCount = flattenChapters(remoteBook.sections)
    .filter((chapter) => !localEpisodeIds.has(chapter.id)).length;

  return {
    localUpdatedAt,
    pendingEpisodeCount,
    remoteUpdatedAt: remoteBook.meta.updatedAt,
    shouldDownload: pendingEpisodeCount > 0,
    title: remoteBook.meta.title,
  };
}

export async function updateKakuyomuSubscription(input: {
  book: BookRecord | null;
  onProgress: (progress: {downloadedEpisodeCount: number; totalEpisodeCount: number}) => void;
  settings: TrackingSettingsRecord;
  shelf: ShelfRecord;
  subscription: TrackingSubscriptionRecord;
}) {
  const remoteBook = await fetchKakuyomuWorkData(input.subscription.externalUrl);
  const localState = input.book ? await readLocalKakuyomuState(input.book) : null;

  if (!input.book || !localState || localState.manifest.meta.workId !== remoteBook.meta.workId) {
    const downloadedBook = await downloadKakuyomuWork(input.subscription.externalUrl, {
      concurrency: input.settings.downloadConcurrency,
      delayMs: input.settings.downloadIntervalMs,
      onProgress: input.onProgress,
    });
    const outputPath = await writeKakuyomuEpub(
      downloadedBook,
      resolveAllowedStoredLibraryPath(input.shelf.uploadsPath),
    );

    return {outputPath};
  }

  const localChaptersById = new Map(localState.chapters.map((chapter) => [chapter.id, chapter]));
  const remoteChapters = flattenChapters(remoteBook.sections);
  const missingChapters = remoteChapters.filter((chapter) => !localChaptersById.has(chapter.id));
  const downloadedMissingChapters = await downloadKakuyomuChapters(missingChapters, {
    concurrency: input.settings.downloadConcurrency,
    delayMs: input.settings.downloadIntervalMs,
    onProgress: input.onProgress,
  });
  const downloadedChaptersById = new Map(downloadedMissingChapters.map((chapter) => [chapter.id, chapter]));
  const chapters = remoteChapters.map((chapter) => {
    const localChapter = localChaptersById.get(chapter.id);

    if (localChapter) {
      return {
        ...chapter,
        bodyXhtml: localChapter.bodyXhtml,
      };
    }

    return downloadedChaptersById.get(chapter.id) as KakuyomuDownloadedChapter;
  });
  const updatedBook: KakuyomuDownloadedBook = {
    ...remoteBook,
    chapters,
  };

  await writeKakuyomuEpubFile(updatedBook, localState.outputPath);
  return {outputPath: localState.outputPath};
}

async function readLocalKakuyomuState(book: BookRecord) {
  const bookFile = getActiveBookFileByBookId(book.id);

  if (!bookFile) {
    return null;
  }

  const outputPath = resolveAllowedStoredLibraryPath(bookFile.storedPath);

  if (!fs.existsSync(outputPath)) {
    return null;
  }

  const state = await readKakuyomuEpubState(outputPath);

  return state ? {...state, outputPath} : null;
}

function flattenChapters(sections: KakuyomuBookData['sections']): KakuyomuChapterRef[] {
  return sections.flatMap((section) => section.chapters);
}
