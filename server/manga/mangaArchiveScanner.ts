import type JSZip from 'jszip';

import {writeCoverAssets} from '../epub/coverAssetProcessor.js';
import type {ScannedBookMetadata} from '../scanning/scannedBookMetadata.js';
import {openMangaVolumeSource} from './mangaSourceLoader.js';
import type {MangaPageEntry} from './mangaSourceTypes.js';
import {getZipMangaPageEntries} from './sources/zipMangaSource.js';

export async function scanMangaArchiveMetadata(input: {
  bookTitle: string;
  filePath: string;
  fileFingerprint: string;
  shouldExtractCover: boolean;
}): Promise<{metadata: ScannedBookMetadata; pageCount: number}> {
  const source = await openMangaVolumeSource(input.filePath);

  try {
    const coverAssets = input.shouldExtractCover
      ? await extractMangaArchiveCoverAssets({
        contentFingerprint: input.fileFingerprint,
        filePath: input.filePath,
        pageEntries: source.pages,
      })
      : {cover: '', coverThumbnail: ''};

    return {
      metadata: {
        embedded: source.metadata?.embedded,
        author: source.metadata?.author ?? '',
        cover: coverAssets.cover,
        coverThumbnail: coverAssets.coverThumbnail,
        description: source.metadata?.description ?? '',
        publisher: source.metadata?.publisher ?? '',
        language: source.metadata?.language ?? '',
        publishedAt: source.metadata?.publishedAt ?? '',
        isbn: source.metadata?.isbn ?? '',
        serialStartedAt: '',
        serialUpdatedAt: '',
        serialUrl: '',
        subjects: source.metadata?.subjects ?? [],
        title: input.bookTitle,
      },
      pageCount: source.pages.length,
    };
  } finally {
    source.release?.();
  }
}

export async function extractMangaArchiveCoverAssets(input: {
  contentFingerprint: string;
  filePath: string;
  pageEntries?: MangaPageEntry[];
}) {
  if (input.pageEntries) {
    return writeMangaCoverFromPageEntry(input.pageEntries[0], input.contentFingerprint);
  }

  const source = await openMangaVolumeSource(input.filePath);

  try {
    return await writeMangaCoverFromPageEntry(source.pages[0], input.contentFingerprint);
  } finally {
    source.release?.();
  }
}

export async function readMangaArchiveImageEntries(filePath: string) {
  const source = await openMangaVolumeSource(filePath);
  return source.pages;
}

export function getMangaArchiveImageEntries(zip: JSZip) {
  return getZipMangaPageEntries(zip);
}

async function writeMangaCoverFromPageEntry(
  coverEntry: MangaPageEntry | undefined,
  contentFingerprint: string,
) {
  if (!coverEntry) {
    throw new Error('Manga archive does not contain readable image pages.');
  }

  return writeCoverAssets({
    buffer: await coverEntry.readBuffer(),
    contentFingerprint,
    extension: coverEntry.extension,
  });
}
