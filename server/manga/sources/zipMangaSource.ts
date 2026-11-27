import fs from 'node:fs';
import path from 'node:path';

import JSZip from 'jszip';

import {compareNaturalText} from '../../sortUtils.js';
import {isMangaImagePath, type MangaPageEntry, type MangaVolumeSource} from '../mangaSourceTypes.js';

export async function openZipMangaSource(filePath: string): Promise<MangaVolumeSource> {
  const zip = await JSZip.loadAsync(await fs.promises.readFile(filePath));
  return createZipMangaSource(zip);
}

export function createZipMangaSource(zip: JSZip): MangaVolumeSource {
  return {
    pages: getZipMangaPageEntries(zip),
  };
}

export function getZipMangaPageEntries(zip: JSZip): MangaPageEntry[] {
  const imageEntries = Object.values(zip.files)
    .filter((entry) => !entry.dir && isMangaImagePath(entry.name))
    .sort((left, right) => compareNaturalText(left.name, right.name));

  if (imageEntries.length === 0) {
    throw new Error('Manga archive does not contain readable image pages.');
  }

  return imageEntries.map((entry) => ({
    extension: path.posix.extname(entry.name).toLowerCase(),
    name: entry.name,
    readBuffer: () => entry.async('nodebuffer'),
  }));
}
