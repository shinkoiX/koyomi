import {createHash} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

import {compareNaturalText} from '../../sortUtils.js';
import {isMangaImagePath, type MangaPageEntry, type MangaVolumeSource} from '../mangaSourceTypes.js';

export interface DirectoryMangaVolumeStats {
  fileFingerprint: string;
  fileMtime: number;
  fileSize: number;
  imagePaths: string[];
}

export function listDirectoryMangaImagePaths(directoryPath: string): string[] {
  const entries = fs.readdirSync(directoryPath, {withFileTypes: true})
    .filter((entry) => entry.isFile() && isMangaImagePath(entry.name))
    .sort((left, right) => compareNaturalText(left.name, right.name));

  return entries.map((entry) => path.join(directoryPath, entry.name));
}

export async function inspectDirectoryMangaVolume(directoryPath: string): Promise<DirectoryMangaVolumeStats> {
  const directoryStat = await fs.promises.stat(directoryPath);
  const imagePaths = listDirectoryMangaImagePaths(directoryPath);
  const hash = createHash('sha256');
  hash.update('directory-manga:v1\n');

  let totalSize = 0;
  let latestMtime = Math.trunc(directoryStat.mtimeMs);

  for (const imagePath of imagePaths) {
    const stat = await fs.promises.stat(imagePath);
    const fileMtime = Math.trunc(stat.mtimeMs);
    const fileName = path.basename(imagePath);

    totalSize += stat.size;
    if (fileMtime > latestMtime) {
      latestMtime = fileMtime;
    }

    hash.update(`${fileName}\0${stat.size}\0${fileMtime}\n`);
  }

  return {
    fileFingerprint: hash.digest('hex'),
    fileMtime: latestMtime,
    fileSize: totalSize,
    imagePaths,
  };
}

export async function openDirectoryMangaSource(directoryPath: string): Promise<MangaVolumeSource> {
  const imagePaths = listDirectoryMangaImagePaths(directoryPath);
  const pages: MangaPageEntry[] = imagePaths.map((imagePath) => {
    const fileName = path.basename(imagePath);

    return {
      extension: path.extname(fileName).toLowerCase(),
      name: fileName,
      readBuffer: () => fs.promises.readFile(imagePath),
    };
  });

  return {pages};
}
