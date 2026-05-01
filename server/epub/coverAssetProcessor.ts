import fs from 'node:fs';
import path from 'node:path';

import sharp from 'sharp';

import {coverAssetsDirectoryPath, coverAssetsPublicPath} from '../dataPaths.js';

export interface CoverAssetPaths {
  cover: string;
  coverThumbnail: string;
}

export async function writeCoverAssets(input: {
  buffer: Buffer;
  contentFingerprint: string;
  extension: string;
  coverDirectoryPath?: string;
  coverPublicBasePath?: string;
}): Promise<CoverAssetPaths> {
  const extension = normalizeExtension(input.extension);
  const coverDirectoryPath = input.coverDirectoryPath ?? coverAssetsDirectoryPath;
  const coverPublicBasePath = input.coverPublicBasePath ?? coverAssetsPublicPath;
  const originalFileName = `${input.contentFingerprint}.${extension}`;
  const thumbnailFileName = `${input.contentFingerprint}.thumb.webp`;
  const originalPath = path.join(coverDirectoryPath, originalFileName);
  const thumbnailPath = path.join(coverDirectoryPath, thumbnailFileName);

  await fs.promises.mkdir(coverDirectoryPath, {recursive: true});

  if (!fs.existsSync(originalPath)) {
    await fs.promises.writeFile(originalPath, input.buffer);
  }

  if (!fs.existsSync(thumbnailPath)) {
    await sharp(input.buffer)
      .rotate()
      .resize({
        fit: 'inside',
        height: 720,
        width: 480,
        withoutEnlargement: true,
      })
      .webp({quality: 80})
      .toFile(thumbnailPath);
  }

  return {
    cover: toPublicAssetPath(coverPublicBasePath, originalFileName),
    coverThumbnail: toPublicAssetPath(coverPublicBasePath, thumbnailFileName),
  };
}

function normalizeExtension(extension: string) {
  const normalized = extension.replace(/^\./, '').toLowerCase();

  if (normalized === 'jpeg') {
    return 'jpg';
  }

  return normalized || 'jpg';
}

function toPublicAssetPath(basePath: string, fileName: string) {
  return `${basePath}/${encodeURIComponent(fileName)}`;
}
