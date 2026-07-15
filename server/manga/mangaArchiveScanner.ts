import fs from 'node:fs';
import path from 'node:path';

import JSZip from 'jszip';

import {writeCoverAssets} from '../epub/coverAssetProcessor.js';
import type {ScannedBookMetadata} from '../scanning/scannedBookMetadata.js';
import {compareNaturalText} from '../sortUtils.js';

const mangaImageExtensions = new Set(['.avif', '.gif', '.jpeg', '.jpg', '.png', '.webp']);

export async function scanMangaArchiveMetadata(input: {
  bookTitle: string;
  filePath: string;
  fileFingerprint: string;
  shouldExtractCover: boolean;
}): Promise<{metadata: ScannedBookMetadata; pageCount: number}> {
  const imageEntries = await readMangaArchiveImageEntries(input.filePath);

  const coverAssets = input.shouldExtractCover
    ? await extractMangaArchiveCoverAssets({
      contentFingerprint: input.fileFingerprint,
      filePath: input.filePath,
      imageEntries,
    })
    : {cover: '', coverThumbnail: ''};

  return {
    metadata: {
      author: '',
      cover: coverAssets.cover,
      coverThumbnail: coverAssets.coverThumbnail,
      description: '',
      publisher: '',
      language: '',
      publishedAt: '',
      isbn: '',
      serialStartedAt: '',
      serialUpdatedAt: '',
      serialUrl: '',
      subjects: [],
      title: input.bookTitle,
    },
    pageCount: imageEntries.length,
  };
}

export async function extractMangaArchiveCoverAssets(input: {
  contentFingerprint: string;
  filePath: string;
  imageEntries?: JSZip.JSZipObject[];
}) {
  const imageEntries = input.imageEntries ?? await readMangaArchiveImageEntries(input.filePath);
  const coverEntry = imageEntries[0];

  return writeCoverAssets({
    buffer: await coverEntry.async('nodebuffer'),
    contentFingerprint: input.contentFingerprint,
    extension: path.posix.extname(coverEntry.name),
  });
}

export async function readMangaArchiveImageEntries(filePath: string) {
  const zip = await JSZip.loadAsync(await fs.promises.readFile(filePath));
  return getMangaArchiveImageEntries(zip);
}

export function getMangaArchiveImageEntries(zip: JSZip) {
  const imageEntries = Object.values(zip.files)
    .filter((entry) => !entry.dir && mangaImageExtensions.has(path.posix.extname(entry.name).toLowerCase()))
    .sort((left, right) => compareNaturalText(left.name, right.name));

  if (imageEntries.length === 0) {
    throw new Error('Manga archive does not contain readable image pages.');
  }

  return imageEntries;
}
